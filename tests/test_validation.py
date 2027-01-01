"""Wrong values sent to the API: always an answer 4xx, never 500, and nothing is saved."""
import json
import re

import pytest
from fastapi.testclient import TestClient
from httpx import Response
from sqlalchemy.orm import Session

from app.api import app
from app.authentication import create_access_token
from app.libs.crypto import create_hash
from app.libs.validators import UNSAVABLE, everywhere, max_bytes, max_depth, upper, without
from app.models import Department, Resource, User
from app.schemes.fields import MAX_INTEGER

type Body = dict[str, object]

TOO_BIG: int = MAX_INTEGER + 1
MISSING_ID: int = MAX_INTEGER
# half of an emoji: correct in JSON, but it can not be written as UTF-8
HALF: str = "a\ud83db"
# hashing takes time, so it is done once
HASH: str = create_hash("secret")
USER: Body = {"username": "val_new", "role": "USER", "jsondata": {}, "password": "secret"}
DEFINITIONS: Body = {"types": [{"code": "SW", "name": "soft", "required": ["species"]}], "parameters": {"species": {"strict": False}}}


class World:
    """An admin who sends the requests, another user, and a department with a resource."""
    admin: User
    user: User
    department: Department
    resource: Resource
    client: TestClient


@pytest.fixture
def world(db: Session) -> World:
    world = World()
    world.department = Department(name="val department", code="VAL", jsondata={"definitions": DEFINITIONS})
    db.add(world.department)
    db.flush()
    world.admin, world.user = [User(username=name, role=role, encrypted_password=HASH, active=True)
                               for name, role in (("val_admin", "ADMIN"), ("val_user", "USER"))]
    world.resource = Resource(code="VAL/OLD", params="TYPE#SOFT", department_id=world.department.id, amount=5)
    db.add_all([world.admin, world.user, world.resource])
    db.commit()
    # an unexpected error has to be seen as 500 and not stop the test
    world.client = TestClient(app, headers={"Authorization": f"Bearer {create_access_token(world.admin)}"}, raise_server_exceptions=False)
    return world


def send(world: World, method: str, path: str, body: Body) -> Response:
    """The client can not send HALF, NaN and Infinity in `json`; anybody else can."""
    return world.client.request(method, path, content=json.dumps(body), headers={"Content-Type": "application/json"})


def nested(depth: int) -> Body:
    value: Body = {}
    for _ in range(depth): value = {"a": value}
    return value


# --- functions ---

def test_max_bytes_counts_bytes() -> None:
    assert max_bytes(4)("ąą") == "ąą"
    with pytest.raises(ValueError, match="longer than 4 bytes"): max_bytes(4)("ąąa")


def test_without() -> None:
    validate = without(re.compile("[xy]"))

    assert validate("abc") == "abc"
    with pytest.raises(ValueError, match="can not contain 'y'"): validate("ayc")


def test_everywhere() -> None:
    validate = everywhere(without(UNSAVABLE))
    correct: Body = {"a": ["ą 😀", 1, None, {"b": True}]}

    assert validate(correct) == correct
    for wrong in ({"a": HALF}, {HALF: 1}, {"a": [{"b": [HALF]}]}, {"a": {"b\0": 1}}):
        with pytest.raises(ValueError, match="can not contain"): validate(wrong)


def test_max_depth() -> None:
    validate = max_depth(2)

    assert validate({"a": [1], "b": {}}) == {"a": [1], "b": {}}
    with pytest.raises(ValueError, match="more than 2 levels"): validate({"a": [{}]})


def test_upper_leaves_other_types() -> None:
    assert (upper("admin"), upper(None), upper(5)) == ("ADMIN", None, 5)


# --- users ---

@pytest.mark.parametrize("wrong", [
    {"password": ""}, {"password": "x" * 73}, {"password": "ą" * 37}, {"password": "a\0b"}, {"password": HALF},
    {"role": "BOSS"}, {"role": ""}, {"role": None}, {"role": HALF},
    {"username": ""}, {"username": "   "}, {"username": "x" * 51}, {"username": "a\0b"}, {"username": HALF},
    {"jsondata": {"a": [HALF]}}, {"jsondata": {HALF: 1}}, {"jsondata": {"a": float("nan")}}, pytest.param({"jsondata": nested(300)}, id="deep jsondata"),
    {"department_id": MISSING_ID}, {"department_id": TOO_BIG},
], ids=ascii)
def test_create_user(db: Session, world: World, wrong: Body) -> None:
    assert send(world, "POST", "/users/", {**USER, **wrong}).status_code == 422
    # the test shares the session with the application, which has a new one for each request
    db.rollback()
    assert db.query(User).filter(User.username.not_in(["VAL_ADMIN", "VAL_USER"]), User.username.like("VAL%")).count() == 0


@pytest.mark.parametrize("wrong", [
    {"role": "BOSS"}, {"role": ""}, {"role": None},
    {"username": ""}, {"username": "  "}, {"username": None}, {"username": "x" * 51}, {"username": "a\0b"},
    {"jsondata": None}, {"jsondata": {"a": HALF}}, {"department_id": MISSING_ID},
], ids=ascii)
def test_change_user(db: Session, world: World, wrong: Body) -> None:
    assert send(world, "PUT", f"/users/{world.user.id}", wrong).status_code == 422
    db.rollback()
    db.refresh(world.user)
    assert (world.user.username, world.user.role, world.user.department_id) == ("VAL_USER", "USER", None)


def test_correct_user_is_saved(world: World) -> None:
    # the longest password, small letters of the role and spaces around the name
    body: Body = {**USER, "username": " val_new ", "role": "supervisor", "password": "ą" * 36, "department_id": world.department.id}
    created = world.client.post("/users/", json=body).json()

    assert (created["username"], created["role"], created["department_code"]) == ("VAL_NEW", "SUPERVISOR", "VAL")
    assert world.client.post("/auth/login", json={"username": "val_new", "password": "ą" * 36}).status_code == 200


def test_missing_department_is_named(world: World) -> None:
    response = world.client.post("/users/", json={**USER, "department_id": MISSING_ID})

    assert response.json() == {"detail": f"department_id {MISSING_ID} does not exist"}


def test_user_with_an_old_wrong_role_can_be_read(db: Session, world: World) -> None:
    world.user.role = "BOSS"
    db.commit()

    assert world.client.get(f"/users/{world.user.id}").json()["role"] == "BOSS"
    assert world.client.get("/users/").status_code == 200


# --- passwords ---

# the answer must not say whether the account exists
@pytest.mark.parametrize("username", ["val_admin", "val_nobody", "a\0b", HALF], ids=ascii)
@pytest.mark.parametrize("password", ["wrong", "x" * 73, "a\0b", HALF], ids=ascii)
def test_login(world: World, username: str, password: str) -> None:
    credentials: dict[str, str] = {"username": username, "password": password}

    responses = [send(world, "POST", "/auth/login", credentials)]
    # a form can not hold half of a pair
    if HALF not in (username, password): responses.append(world.client.post("/token", data=credentials))
    for response in responses:
        assert (response.status_code, response.json()) == (401, {"detail": "Incorrect username or password"})


def test_change_password(world: World) -> None:
    own, other = [f"/users/{user.id}/change_password" for user in (world.admin, world.user)]

    for password in ("x" * 73, HALF):
        assert send(world, "PUT", own, {"old_password": password, "new_password": "new"}).status_code == 400
    for password in ("", "x" * 73, "a\0b", HALF):
        assert send(world, "PUT", other, {"new_password": password}).status_code == 422


# --- departments ---

@pytest.mark.parametrize("wrong", [{"code": ""}, {"code": " "}, {"code": "x" * 51}, {"name": ""}, {"name": "x" * 51}, {"name": "a\0b"}, {"name": HALF}, {"name": None}], ids=ascii)
def test_departments(db: Session, world: World, wrong: Body) -> None:
    assert send(world, "POST", "/departments/", {"name": "val new", "code": "VAN", **wrong}).status_code == 422
    assert send(world, "PUT", f"/departments/{world.department.id}", wrong).status_code == 422
    db.refresh(world.department)
    assert (world.department.name, world.department.code) == ("VAL DEPARTMENT", "VAL")


# one department like this would break the list for everybody, or its own definitions
@pytest.mark.parametrize("wrong", [
    {"types": None}, {"types": {}}, {"types": [{"code": "SW"}]}, {"types": [{"code": 5, "name": "soft"}]},
    {"types": [{"code": "SW", "name": "soft", "minimalunit": 1.5}]}, {"parameters": {"species": None}}, {"parameters": {"species": {"values": "A"}}},
    {"types": [{"code": "SW", "name": HALF}]}, {"parameters": {HALF: {}}}, {"note": "a\0b"}, {"note": float("nan")}, pytest.param({"note": nested(300)}, id="deep"),
], ids=ascii)
def test_shape_of_definitions(db: Session, world: World, wrong: Body) -> None:
    assert send(world, "POST", "/departments/", {"name": "val new", "code": "VAN", "definitions": wrong}).status_code == 422
    db.rollback()
    assert send(world, "PUT", f"/departments/{world.department.id}", {"definitions": wrong}).status_code == 422
    db.rollback()
    db.refresh(world.department)
    assert world.department.definitions == DEFINITIONS


def test_rules_of_definitions(db: Session, world: World) -> None:
    """All rules are in tests/services/test_definitions_validator.py."""
    wrong: Body = {"types": [{"code": "SW", "name": "soft"}, {"code": "sw", "name": "hard", "required": ["ghost"]}]}
    problems: list[Body] = [{"path": "types.1.code", "rule": "duplicate"}, {"path": "types.1.required.0", "rule": "undefinedParam"}]

    for method, path in (("POST", "/departments/"), ("PUT", f"/departments/{world.department.id}")):
        response = send(world, method, path, {"name": "val new", "code": "VAN", "definitions": wrong})
        assert (response.status_code, response.json()) == (422, {"detail": problems})
        db.rollback()
    # nothing of the request is saved, the name neither
    db.refresh(world.department)
    assert (world.department.name, world.department.definitions) == ("VAL DEPARTMENT", DEFINITIONS)
    assert db.query(Department).filter(Department.code == "VAN").count() == 0


def test_correct_definitions_are_saved_with_a_new_department(world: World) -> None:
    created = world.client.post("/departments/", json={"name": "val new", "code": "VAN", "definitions": DEFINITIONS}).json()

    assert created["definitions"] == DEFINITIONS
    assert world.client.post("/resources/", json=new_resource(world, department_id=created["id"])).json()["code"] == "VAN/SW/X"


def test_resources_stay_after_their_type_is_removed(db: Session, world: World) -> None:
    resource_id: int = world.client.post("/resources/", json=new_resource(world)).json()["id"]
    before = world.client.get(f"/resources/{resource_id}").json()

    assert world.client.put(f"/departments/{world.department.id}", json={"definitions": {}}).status_code == 200
    db.expire_all()
    assert world.client.get(f"/resources/{resource_id}").json() == before


def test_wrong_definitions_are_named_without_the_value(world: World) -> None:
    response = world.client.put(f"/departments/{world.department.id}", json={"definitions": {"types": [{"code": ["private"], "name": "soft"}]}})

    assert response.json()["detail"][0]["msg"] == "Value error, types.0.code: Input should be a valid string"
    assert "private" not in response.text


def test_definitions_are_saved_as_they_were_sent(world: World) -> None:
    sent: Body = {"types": [{"code": "sw", "name": "soft"}], "parameters": {"species": {"values": ["cedar"]}}}
    path: str = f"/departments/{world.department.id}"

    assert world.client.put(path, json={"definitions": sent}).json()["definitions"] == sent
    assert world.client.get(f"{path}/definitions").json()["parameters"]["species"]["values"] == ["CEDAR"]


def test_department_with_old_wrong_definitions_can_be_read_and_renamed(db: Session, world: World) -> None:
    world.department.definitions = {"types": [{"code": "SW"}]}
    db.commit()

    assert world.client.get("/departments/").status_code == 200
    assert world.client.put(f"/departments/{world.department.id}", json={"name": "val renamed"}).json()["name"] == "VAL RENAMED"


@pytest.mark.parametrize("unreadable", [{"types": [{"code": "SW"}]}, {"types": None}, {"parameters": []}, ["types"]])
def test_unreadable_definitions_are_a_conflict(db: Session, world: World, unreadable: object) -> None:
    """Not a 500: the client shows a message about it, and lets enter them again."""
    world.department.definitions = unreadable
    db.commit()

    assert world.client.get(f"/departments/{world.department.id}/definitions").status_code == 409
    assert world.client.post("/resources/", json=new_resource(world)).status_code == 409


def test_old_types_with_the_same_name_are_all_read(db: Session, world: World) -> None:
    """The edit form sends back what it got, so a type left out here would be lost."""
    world.department.definitions = {"types": [{"code": "A", "name": "soft"}, {"code": "B", "name": "soft"}]}
    db.commit()

    types = world.client.get(f"/departments/{world.department.id}/definitions").json()["types"]
    assert [type["code"] for type in types] == ["A", "B"]


def test_repeated_name_with_brackets_is_whole(world: World) -> None:
    body: Body = {"name": "val (old)", "code": "VAN"}
    assert world.client.post("/departments/", json=body).status_code == 200

    response = world.client.post("/departments/", json={**body, "code": "VAO"})
    assert (response.status_code, response.json()) == (409, {"detail": "name VAL (OLD) already exists"})


# --- resources ---

def new_resource(world: World, species: str = "X", **changes: object) -> Body:
    return {"amount": 1, "department_id": world.department.id, "params": {"type": "soft", "species": species}, **changes}


@pytest.mark.parametrize("wrong", [
    {"amount": TOO_BIG}, {"amount": -1}, {"amount": float("nan")}, {"amount": float("inf")}, {"department_id": TOO_BIG},
    {"description": "x" * 501}, {"description": "a\0b"}, {"description": HALF},
    {"species": "a\0b"}, {"species": HALF}, {"params": {"type": "soft", "species": "X", HALF: "1"}},
], ids=ascii)
def test_create_resource(world: World, wrong: Body) -> None:
    assert send(world, "POST", "/resources/", new_resource(world, **wrong)).status_code == 422


def test_code_of_resource_has_a_limit(world: World) -> None:
    longest: str = "X" * (50 - len("VAL/SW/"))

    assert len(world.client.post("/resources/", json=new_resource(world, longest)).json()["code"]) == 50
    response = world.client.post("/resources/", json=new_resource(world, longest + "X"))
    assert (response.status_code, response.json()) == (422, {"detail": [{"param": "type", "rule": "codeTooLong"}]})


@pytest.mark.parametrize("operation, amount, status_code", [
    ("push", TOO_BIG, 422), ("pop", TOO_BIG, 422), ("set", TOO_BIG, 422),
    # together with the 5 that are there
    ("push", MAX_INTEGER - 4, 409), ("push", MAX_INTEGER - 5, 200), ("set", MAX_INTEGER, 200),
])
def test_amount_has_a_limit(db: Session, world: World, operation: str, amount: int, status_code: int) -> None:
    assert world.client.put(f"/resources/{world.resource.id}/{operation}", json={"amount": amount}).status_code == status_code
    db.refresh(world.resource)
    assert world.resource.amount == (MAX_INTEGER if status_code == 200 else 5)


# one wrong comment would break the history for everybody, and an entry can not be deleted
@pytest.mark.parametrize("message", [HALF, "a\0b", "x" * 501], ids=ascii)
@pytest.mark.parametrize("operation", ["push", "pop", "set"])
def test_message_of_operation(db: Session, world: World, operation: str, message: str) -> None:
    assert send(world, "PUT", f"/resources/{world.resource.id}/{operation}", {"amount": 1, "message": message}).status_code == 422
    db.refresh(world.resource)
    assert world.resource.amount == 5


def test_longest_message_is_saved(world: World) -> None:
    message: str = "😀" * 500
    assert send(world, "PUT", f"/resources/{world.resource.id}/push", {"amount": 1, "message": message}).status_code == 200

    assert [entry["message"] for entry in world.client.get("/entries/?search=VAL/OLD").json()] == [message]


# --- answers ---

def test_answer_does_not_repeat_the_values(world: World) -> None:
    response = world.client.post("/users/", json={**USER, "password": "private" * 20})

    assert [(problem["loc"], problem["msg"]) for problem in response.json()["detail"]] == [(["body", "password"], "Value error, can not be longer than 72 bytes")]
    assert "private" not in response.text


# --- lists ---

@pytest.mark.parametrize("path", ["/resources/?search=a%00b", "/entries/?search=a%00b", f"/users/?offset={10 ** 20}"])
def test_lists(world: World, path: str) -> None:
    assert world.client.get(path).status_code == 422


# --- a deleted department ---

def test_resource_stays_after_its_department_is_deleted(db: Session, world: World) -> None:
    path: str = f"/resources/{world.resource.id}"
    assert world.client.delete(f"/departments/{world.department.id}").status_code == 200
    db.expire_all()

    shown = world.client.get(path)
    assert (shown.status_code, shown.json()["department_id"], shown.json()["department_code"]) == (200, None, None)
    assert [resource["id"] for resource in world.client.get("/resources/?search=VAL/OLD").json()] == [world.resource.id]
    assert world.client.put(f"{path}/push", json={"amount": 1}).json()["amount"] == 6
    assert world.client.put(path, json={"status": "OBSOLETE"}).status_code == 200
    assert world.client.get(f"/entries/?resource_id={world.resource.id}").status_code == 200
    # a new one still needs a department
    assert world.client.post("/resources/", json=new_resource(world, department_id=None)).status_code == 422
