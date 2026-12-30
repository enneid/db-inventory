import json
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.authentication import get_current_user
from app.errors import register_error_handlers
from app.models import Department, Resource
from app.roles import AdminRole, SupervisorRole, DepartmentUserRole, BaseRole
from app.routes.__define_crud_router__ import require_guard, no_department, __guard_for
from tests.conftest import make_user


# --- require_guard on a minimal app: role x user x department_id -----------

def department_from_query(department_id: int | None = None) -> int | None:
    return department_id


def guarded_app(role) -> FastAPI:
    mini = FastAPI()
    register_error_handlers(mini)

    @mini.get("/check", dependencies=[require_guard(role, department_from_query)])
    def check():
        return {"ok": True}

    return mini


ADMIN = ("ADMIN", None)
SUPER_1 = ("SUPERVISOR", 1)
USER_1 = ("USER", 1)
GUEST = ("GUEST", 1)

# The client runs the same cases: web/tests/libs/roles.test.ts
FIXTURE = json.loads((Path(__file__).parent / "fixtures/role_access.json").read_text())
ROLES = {"admin": AdminRole, "supervisor": SupervisorRole, "department_user": DepartmentUserRole}

CASES = [(ROLES[case["role"]], case["user"], case["department_id"], case["allowed"]) for case in FIXTURE["roles"]] + [
    # the client does not have this role
    (BaseRole, GUEST,  None, True),
    (BaseRole, USER_1, 2,    True),
]


@pytest.mark.parametrize("role, user, department_id, allowed", CASES)
def test_require_guard(role, user, department_id, allowed):
    mini = guarded_app(role)
    mini.dependency_overrides[get_current_user] = lambda: make_user(*user)
    params = {} if department_id is None else {"department_id": department_id}

    response = TestClient(mini).get("/check", params=params)

    assert response.status_code == (200 if allowed else 403)


# --- __guard_for: picking the role and source from the map ----------------

@pytest.fixture
def guard_calls(monkeypatch):
    """Make require_guard return the (role, source) it was called with instead of a guard."""
    import app.routes.__define_crud_router__ as module
    monkeypatch.setattr(module, "require_guard", lambda role, source=no_department: (role, source))


def test_guard_for_uses_action_entry(guard_calls):
    roles = {"get": (DepartmentUserRole, department_from_query), "default": (SupervisorRole, no_department)}
    assert __guard_for("get", roles) == (DepartmentUserRole, department_from_query)


def test_guard_for_falls_back_to_default(guard_calls):
    roles = {"default": (SupervisorRole, department_from_query)}
    assert __guard_for("delete", roles) == (SupervisorRole, department_from_query)


def test_guard_for_without_default_is_admin(guard_calls):
    assert __guard_for("delete", {}) == (AdminRole, no_department)


# --- real app: admin-only CRUD routes -------------------------------------

# /resources has its own roles and is tested separately below.
CRUD_ROUTES = [
    ("GET",    "/users/"),
    ("GET",    "/users/count"),
    ("POST",   "/users/"),
    ("GET",    "/users/1"),
    ("PUT",    "/users/1"),
    ("DELETE", "/users/1"),

    ("GET",    "/departments/"),
    ("GET",    "/departments/count"),
    ("POST",   "/departments/"),
    ("GET",    "/departments/1"),
    ("PUT",    "/departments/1"),
    ("DELETE", "/departments/1"),

    ("GET",    "/entries/"),
    ("GET",    "/entries/count"),
    ("POST",   "/entries/"),
    ("GET",    "/entries/1"),
    ("DELETE", "/entries/1"),
]


@pytest.mark.parametrize("method, path", CRUD_ROUTES)
@pytest.mark.parametrize("user", [SUPER_1, USER_1, GUEST])
def test_crud_routes_deny_non_admin(login_as, user, method, path):
    client = login_as(*user)
    print(path)
    response = client.request(method, path)
    assert response.status_code == 403


@pytest.mark.parametrize("method, path", [("GET", "/departments/"), ("GET", "/users/")])
def test_crud_routes_allow_admin(login_as, method, path):
    """Reads from the database (read-only), so it needs a running PostgreSQL."""
    client = login_as(*ADMIN)
    assert client.request(method, path).status_code == 200


# /departments and /users, from the file shared with the client. The record does not exist and the body is wrong
# for most actions: the guard answers before that is checked.
ACTIONS = {
    "index":           ("GET",  "/{0}/"),
    "get":             ("GET",  "/{0}/0"),
    "create":          ("POST", "/{0}/"),
    "update":          ("PUT",  "/{0}/0"),
    "change_password": ("PUT",  "/{0}/0/change_password"),
}


@pytest.mark.parametrize("resource, action, role", [
    (resource, action, role) for resource in ["departments", "users"] for action, role in FIXTURE[resource].items()
])
@pytest.mark.parametrize("user", [ADMIN, SUPER_1, USER_1, GUEST])
def test_admin_resources(login_as, db, resource, action, role, user):
    method, path = ACTIONS[action]
    body = None if method == "GET" else {"new_password": "new secret"}

    response = login_as(*user).request(method, path.format(resource), json=body)

    assert (response.status_code != 403) == ROLES[role]().check_role(make_user(*user))


# --- real app: /resources, access depends on the department ---------------

@pytest.fixture
def own(db) -> Department:
    return add_department(db, "OWN")


@pytest.fixture
def foreign(db) -> Department:
    return add_department(db, "FOR")


def add_department(db, code: str) -> Department:
    """Add a department with one parameterless type and one resource."""
    definitions = {"types": [{"code": "GL", "name": "glue", "required": []}], "parameters": {}}
    department = Department(name=f"test {code}", code=code, jsondata={"definitions": definitions})
    db.add(department)
    db.flush()
    db.add(Resource(code=f"{code}/TEST", params="TYPE#TEST", department_id=department.id, amount=5))
    db.flush()
    return department


def resource_of(db, department: Department) -> Resource:
    return db.query(Resource).filter_by(department_id=department.id).one()


# role, status in own department, status in a foreign department
MEMBER_ACCESS = [
    ("ADMIN",      200, 200),
    ("SUPERVISOR", 200, 403),
    ("USER",       200, 403),
    ("GUEST",      403, 403),
]
SUPERVISOR_ACCESS = [
    ("ADMIN",      200, 200),
    ("SUPERVISOR", 200, 403),
    ("USER",       403, 403),
    ("GUEST",      403, 403),
]
ACCESS = {"department_user": MEMBER_ACCESS, "supervisor": SUPERVISOR_ACCESS}


def access_to(action: str) -> list[tuple[str, int, int]]:
    """Expected statuses of an action on resources, from the file shared with the client."""
    return ACCESS[FIXTURE["resources"][action]]


@pytest.mark.parametrize("role, own_status, foreign_status", access_to("get"))
def test_resource_get(login_as, db, own, foreign, role, own_status, foreign_status):
    client = login_as(role, own.id)
    assert client.get(f"/resources/{resource_of(db, own).id}").status_code == own_status
    assert client.get(f"/resources/{resource_of(db, foreign).id}").status_code == foreign_status


@pytest.mark.parametrize("path", ["/resources/", "/resources/count"])
@pytest.mark.parametrize("role, own_status, foreign_status", access_to("index"))
def test_resource_index_and_count(login_as, own, foreign, path, role, own_status, foreign_status):
    client = login_as(role, own.id)
    assert client.get(path, params={"department_id": own.id}).status_code == own_status
    assert client.get(path, params={"department_id": foreign.id}).status_code == foreign_status


@pytest.mark.parametrize("role, status", [("ADMIN", 200), ("SUPERVISOR", 403), ("USER", 403), ("GUEST", 403)])
def test_resource_index_without_department(login_as, own, role, status):
    assert login_as(role, own.id).get("/resources/").status_code == status


def test_resource_index_lists_only_requested_department(login_as, own, foreign):
    response = login_as("USER", own.id).get("/resources/", params={"department_id": own.id})
    assert {resource["department_id"] for resource in response.json()} == {own.id}


@pytest.mark.parametrize("role, own_status, foreign_status", access_to("create"))
def test_resource_create(login_as, own, foreign, role, own_status, foreign_status):
    client = login_as(role, own.id)
    for department, status in [(own, own_status), (foreign, foreign_status)]:
        body = {"amount": 1, "department_id": department.id, "params": {"type": "glue"}}
        assert client.post("/resources/", json=body).status_code == status


def test_resource_create_checks_department_from_body(login_as, own, foreign):
    body = {"amount": 1, "department_id": foreign.id, "params": {"type": "glue"}}
    response = login_as("SUPERVISOR", own.id).post("/resources/", params={"department_id": own.id}, json=body)
    assert response.status_code == 403


@pytest.mark.parametrize("operation, role, own_status, foreign_status", [
    (operation, *access) for operation in ["push", "pop", "set"] for access in access_to(operation)
])
def test_resource_operations(login_as, db, own, foreign, operation, role, own_status, foreign_status):
    client = login_as(role, own.id)
    for department, status in [(own, own_status), (foreign, foreign_status)]:
        path = f"/resources/{resource_of(db, department).id}/{operation}"
        assert client.put(path, json={"amount": 1}).status_code == status


@pytest.mark.parametrize("method, role, own_status, foreign_status", [
    (method, *access) for method in ["update", "delete"] for access in access_to(method)
])
def test_resource_update_and_delete(login_as, db, own, foreign, method, role, own_status, foreign_status):
    client = login_as(role, own.id)
    for department, status in [(own, own_status), (foreign, foreign_status)]:
        resource = resource_of(db, department)
        resource.status = "OBSOLETE"  # only such a resource can be deleted
        db.flush()
        path = f"/resources/{resource.id}"
        response = client.put(path, json={"description": "test"}) if method == "update" else client.delete(path)
        assert response.status_code == status


@pytest.mark.parametrize("role, own_status, foreign_status", SUPERVISOR_ACCESS)
def test_department_definitions(login_as, own, foreign, role, own_status, foreign_status):
    client = login_as(role, own.id)
    assert client.get(f"/departments/{own.id}/definitions").status_code == own_status
    assert client.get(f"/departments/{foreign.id}/definitions").status_code == foreign_status
