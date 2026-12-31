"""GET /entries/: filters, order and access."""
import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api import app
from app.authentication import create_access_token
from app.models import Department, Entry, Resource, User


class World:
    """Two departments with a resource each; in the first one two users work."""


@pytest.fixture
def world(db) -> World:
    world = World()
    world.own, world.foreign = [Department(name=f"test {code}", code=code, jsondata={}) for code in ("TE", "TF")]
    db.add_all([world.own, world.foreign])
    db.flush()
    world.cedar, world.steel = [Resource(code=code, params="TYPE#TEST", department_id=department.id, amount=1)
                                for code, department in (("TE/CEDAR", world.own), ("TF/STEEL", world.foreign))]
    world.admin, world.supervisor, world.user = [
        User(username=name, role=role, encrypted_password="x", active=True, department_id=world.own.id)
        for name, role in (("tzenobia", "admin"), ("tkowalska", "supervisor"), ("twisniewski", "user"))]
    db.add_all([world.cedar, world.steel, world.admin, world.supervisor, world.user])
    db.flush()
    rows = [
        (world.cedar, world.user, "PUSH"),
        (world.cedar, world.supervisor, "POP"),
        (world.steel, world.user, "POP"),
        (world.steel, world.admin, "SET"),
    ]
    # the last two have the same date
    world.entries = [
        Entry(resource_id=resource.id, resource_code=resource.code, department_id=resource.department_id,
              department_code=resource.department.code, user_id=user.id, username=user.username, operation=operation,
              amount=1, message="test", created_at=datetime.datetime(2999, 1, min(day, 3)))
        for day, (resource, user, operation) in enumerate(rows, start=1)]
    for entry in world.entries:
        db.add(entry)
        db.flush()
    world.ids = [entry.id for entry in world.entries]
    return world


def get(user: User, path="/entries/", **params):
    client = TestClient(app, headers={"Authorization": f"Bearer {create_access_token(user)}"})
    return client.get(path, params=params)


def numbers(world, user: User, **params) -> list[int]:
    """Numbers (1-4) of the entries of the test in the answer."""
    response = get(user, **params)
    assert response.status_code == 200
    assert get(user, "/entries/count", **{k: v for k, v in params.items() if k != "limit"}).status_code == 200
    return [world.ids.index(entry["id"]) + 1 for entry in response.json() if entry["id"] in world.ids]


def test_newest_first(world):
    assert numbers(world, world.admin) == [4, 3, 2, 1]
    assert numbers(world, world.admin, limit=1) == [4]


def test_filters(world):
    admin = world.admin
    assert numbers(world, admin, resource_id=world.cedar.id) == [2, 1]
    assert numbers(world, admin, department_id=world.foreign.id) == [4, 3]
    assert numbers(world, admin, user_id=world.user.id) == [3, 1]
    assert numbers(world, admin, user_id=world.user.id, resource_id=world.steel.id) == [3]
    assert numbers(world, admin, operation="POP") == [3, 2]
    assert get(admin, operation="wrong").status_code == 422


def test_count_uses_the_filters(world):
    assert get(world.admin, "/entries/count", resource_id=world.cedar.id).json() == 2


def test_search(world):
    assert numbers(world, world.admin, search="ceder") == [2, 1]
    assert numbers(world, world.admin, search="tkowalsak") == [2]
    assert numbers(world, world.admin, search="cedar wisniewski") == [1]


def test_supervisor_reads_only_own_department(world):
    supervisor = world.supervisor
    assert numbers(world, supervisor, department_id=world.own.id) == [2, 1]
    # the other filters do not widen it
    assert numbers(world, supervisor, department_id=world.own.id, resource_id=world.steel.id) == []
    for params in [{}, {"department_id": world.foreign.id}, {"resource_id": world.cedar.id}, {"user_id": world.user.id}]:
        assert get(supervisor, **params).status_code == 403
        assert get(supervisor, "/entries/count", **params).status_code == 403


def test_user_reads_only_own_entries(world):
    user = world.user
    assert numbers(world, user, user_id=user.id) == [3, 1]
    assert numbers(world, user, user_id=user.id, resource_id=world.cedar.id) == [1]
    for params in [{}, {"department_id": world.own.id}, {"resource_id": world.cedar.id}, {"user_id": world.admin.id}]:
        assert get(user, **params).status_code == 403
        assert get(user, "/entries/count", **params).status_code == 403


def test_own_entry_gives_no_other_access(world):
    """The rest of the audit log is for admins only."""
    assert get(world.user, f"/entries/{world.ids[0]}").status_code == 403
    assert get(world.user, f"/entries/{world.ids[0]}", user_id=world.user.id).status_code == 403


@pytest.mark.parametrize("method, path", [("POST", "/entries/"), ("PUT", "/entries/{id}"), ("DELETE", "/entries/{id}")])
def test_nobody_changes_the_audit_log(db: Session, world: World, method: str, path: str) -> None:
    entry_id: int = world.ids[0]
    count: int = db.scalar(select(func.count()).select_from(Entry))
    # a correct body, so that only the missing action can stop the request
    body: dict[str, object] = {"resource_code": "TE/CEDAR", "department_code": "TE", "username": "SOMEBODY",
                               "operation": "SET", "message": "forged", "amount": 99}
    client = TestClient(app, headers={"Authorization": f"Bearer {create_access_token(world.admin)}"})

    response = client.request(method, path.format(id=entry_id), json=body)

    assert response.status_code == 405
    db.expire_all()
    assert db.scalar(select(func.count()).select_from(Entry)) == count
    assert db.get(Entry, entry_id).message == "test"
