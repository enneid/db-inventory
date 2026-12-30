import logging
import re
import sys
import time

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import app
from app.authentication import create_access_token
from app.cruds import ResourceCruds
from app.libs.crypto import create_hash
from app.libs.request_log import RequestLogMiddleware
from app.models.department import Department
from app.models.resource import Resource
from app.models.user import User
from app.setup.database import engine
from app.setup.logging import configure_logging
from app.setup.settings import is_enabled, logger as settings

SQL_LOGGER = "sqlalchemy.engine.Engine"


@pytest.fixture
def log_to(tmp_path, monkeypatch):
    """Configures the logging again, with a temporary file; returns a function that reads it."""
    loggers = [logging.getLogger(name) for name in (None, SQL_LOGGER, "sqlalchemy.pool")]
    before = [(logger, logger.level, logger.handlers[:], logger.filters[:]) for logger in loggers]
    path = tmp_path / "log.log"
    # the client of the tests logs its requests
    monkeypatch.setattr(logging.getLogger("httpx"), "disabled", True)

    def _log_to(**changes):
        configure_logging({**settings, "filename": str(path), **changes})
        return lambda: path.read_text() if path.exists() else ""

    yield _log_to
    for logger, level, handlers, filters in before:
        for handler in logger.handlers[:]:
            if handler not in handlers:
                logger.removeHandler(handler)
                handler.close()
        logger.setLevel(level)
        logger.filters[:] = filters


@pytest.fixture
def read_log(log_to):
    return log_to()


# before db: a connection checks the level of the logger when it is opened
@pytest.fixture
def read_debug_log(log_to):
    return log_to(level="DEBUG", filelevel="DEBUG")


@pytest.fixture
def admin(db) -> User:
    user = User(username="log_admin", role="ADMIN", encrypted_password=create_hash("secret-old"), active=True)
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def client(admin) -> TestClient:
    return TestClient(app, headers={"Authorization": f"Bearer {create_access_token(admin)}"})


@pytest.fixture
def resource(db) -> Resource:
    department = Department(code="LG", name="log department")
    resource = Resource(code="LG/ONE", params="TYPE#ONE", amount=10, department=department)
    db.add_all([department, resource])
    db.commit()
    return resource


def messages(text: str) -> list[str]:
    # a query takes several lines, only the first one has the time
    return [line.split(" - ", 1)[1] for line in text.splitlines() if " - " in line]


REQUEST = re.compile(r"\w+ - \d{3} [A-Z]+ /")


def actions(text: str) -> list[str]:
    return [line for line in messages(text) if not REQUEST.match(line)]


def requests(text: str) -> list[str]:
    """Lines of the requests, with N as the time."""
    return [re.sub(r" \d+ ms", " N ms", line) for line in messages(text) if REQUEST.match(line)]




def test_changes_of_resource_are_logged(read_log, client, admin, resource):
    who, what = f"INFO - LOG_ADMIN({admin.id})", f"Resource {resource.id} LG/ONE"

    client.put(f"/resources/{resource.id}/pop", json={"amount": 3, "message": "private note"})
    client.put(f"/resources/{resource.id}", json={"status": "OBSOLETE", "description": "private text"})
    client.delete(f"/resources/{resource.id}")

    assert actions(read_log()) == [
        f"{who} pop {what}: 3",
        f"{who} update {what}: description, status",
        f"{who} delete {what}",
    ]


def test_created_resource_is_logged(read_log, client, admin, db):
    definitions = {"types": [{"name": "one", "code": "ONE", "required": []}], "parameters": {}}
    department = Department(code="LG", name="log department", definitions=definitions)
    db.add(department)
    db.commit()

    created = client.post("/resources/", json={"department_id": department.id, "params": {"type": "one"}, "amount": 1})

    assert created.status_code == 200, created.text
    assert actions(read_log()) == [f"INFO - LOG_ADMIN({admin.id}) create Resource {created.json()['id']} {created.json()['code']}"]


def test_changes_of_user_are_logged_without_values(read_log, client, admin):
    who = f"INFO - LOG_ADMIN({admin.id})"
    created = client.post("/users/", json={"username": "log_user", "password": "secret-new", "role": "BASE", "jsondata": {}}).json()
    what = f"User {created['id']} LOG_USER"

    # the username is sent, but it stays the same
    client.put(f"/users/{created['id']}", json={"username": "log_user", "role": "SUPERVISOR"})
    client.put(f"/users/{created['id']}", json={"role": "SUPERVISOR"})
    client.put(f"/users/{created['id']}/change_password", json={"new_password": "secret-newer"})

    assert actions(read_log()) == [
        f"{who} create {what}",
        f"{who} update {what}: role",
        f"{who} update {what}: no changes",
        f"{who} change_password {what}",
    ]


def test_reads_are_logged_only_at_debug(read_debug_log, client, admin, resource):
    client.get("/resources/")
    client.get(f"/resources/{resource.id}")

    lines = messages(read_debug_log())
    assert f"DEBUG - LOG_ADMIN({admin.id}) index Resource" in lines
    assert f"DEBUG - LOG_ADMIN({admin.id}) show Resource {resource.id} LG/ONE" in lines


def test_reads_and_sql_are_not_logged_at_info(read_log, client, resource):
    client.get("/resources/")
    client.get(f"/resources/{resource.id}")

    assert read_log() == ""


@pytest.mark.parametrize("path, body", [("/auth/login", "json"), ("/token", "data")])
def test_logins_are_logged(read_log, admin, path, body):
    client = TestClient(app)
    client.post(path, **{body: {"username": "log_admin", "password": "secret-old"}})
    client.post(path, **{body: {"username": "log_admin", "password": "secret-wrong"}})

    assert actions(read_log()) == [f"INFO - LOG_ADMIN({admin.id}) login", "WARNING - login failed: log_admin"]


def test_username_can_not_add_a_line(read_log, db):
    TestClient(app).post("/auth/login", json={"username": "x\n2026 - INFO - ADMIN(1) login", "password": "x"})

    assert actions(read_log()) == [r"WARNING - login failed: x\n2026 - INFO - ADMIN(1) login"]


# --- requests ---

def test_successful_change_is_logged_with_time(read_log, client, resource):
    client.put(f"/resources/{resource.id}/pop", json={"amount": 3})

    assert requests(read_log()) == [f"INFO - 200 PUT /resources/{resource.id}/pop N ms"]
    assert re.search(r"/pop \d+ ms$", read_log(), re.MULTILINE)


def test_successful_read_is_logged_at_debug_without_query(read_debug_log, client):
    client.get("/resources/?search=private")

    assert requests(read_debug_log()) == ["DEBUG - 200 GET /resources/ N ms"]


def test_rejected_requests_have_one_line_with_reason(read_log, client, admin):
    # the conflict breaks the session shared with the test
    admin_id = admin.id
    client.get("/resources/0")
    client.delete(f"/users/{admin_id}")
    client.post("/departments/", json={"code": "LGX", "name": "one"})
    client.post("/departments/", json={"code": "LGX", "name": "two"})

    lines = messages(read_log())
    assert [line for line in requests(read_log()) if line.startswith("WARNING")] == [
        "WARNING - 404 GET /resources/0 N ms: Resource 0 not found",
        f"WARNING - 403 DELETE /users/{admin_id} N ms: you can not delete your own account",
        "WARNING - 409 POST /departments/ N ms: code LGX already exists",
    ]
    assert sum(line.startswith("WARNING") for line in lines) == 3


def test_expired_session_is_not_a_warning(read_log, db):
    TestClient(app).get("/users/me/")

    assert messages(re.sub(r"\d+ ms", "N ms", read_log())) == ["INFO - 401 GET /users/me/ N ms"]


def test_invalid_body_is_logged_without_values(read_log, client):
    response = client.put("/users/1/change_password", json={"new_password": "secret" * 20})

    # the answer stays the one of FastAPI
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "new_password"]
    assert requests(read_log()) == ["WARNING - 422 PUT /users/1/change_password N ms: invalid body.new_password"]
    assert "secret" not in read_log()


def test_server_error_is_logged_with_traceback(read_log, client, monkeypatch):
    def fail(*args, **params):
        raise RuntimeError(f"broken {create_hash('secret')}")

    monkeypatch.setattr(ResourceCruds, "get_records", fail)
    with pytest.raises(RuntimeError): client.get("/resources/")

    assert requests(read_log()) == ["ERROR - 500 GET /resources/ N ms: RuntimeError"]
    assert "Traceback" in read_log() and "RuntimeError: broken ***" in read_log()


@pytest.mark.parametrize("slow_ms, expected", [
    (20, ["WARNING - 200 GET /slow N ms: slow"]),
    (10_000, []),
    (0, []),
])
def test_slow_read_is_a_warning(read_log, slow_ms, expected):
    slow_app = FastAPI()
    slow_app.add_middleware(RequestLogMiddleware, slow_ms=slow_ms)
    slow_app.get("/slow")(lambda: time.sleep(0.03))
    TestClient(slow_app).get("/slow")

    assert requests(read_log()) == expected


# --- secrets ---

@pytest.mark.parametrize("hide_parameters", [True, False])
def test_no_passwords_in_queries(read_debug_log, db, client, monkeypatch, hide_parameters):
    monkeypatch.setattr(engine, "hide_parameters", hide_parameters)

    client.post("/users/", json={"username": "log_user", "password": "secret-new", "role": "BASE", "jsondata": {}})
    client.post("/auth/login", json={"username": "log_user", "password": "secret-new"})
    client.post("/token", data={"username": "log_user", "password": "secret-new"})

    text = read_debug_log()
    assert "DEBUG - INSERT INTO users" in text
    assert "secret-new" not in text
    assert "$2b$" not in text
    # the value from the INSERT shows whether the option works
    assert ("'encrypted_password': '***'" in text) != hide_parameters


def test_hashes_are_masked_in_tracebacks(read_log):
    try:
        raise ValueError(create_hash("secret"))
    except ValueError:
        logging.getLogger("anything").exception("failed")

    assert "ValueError: ***" in read_log()
    assert "$2b$" not in read_log()


def test_hashes_are_masked_in_uvicorn_console(log_to, capsys):
    uvicorn_logger = logging.getLogger("uvicorn")
    handler = logging.StreamHandler(sys.stderr)
    uvicorn_logger.addHandler(handler)
    try:
        log_to()
        uvicorn_logger.error("hash %s", create_hash("secret"))
    finally:
        uvicorn_logger.removeHandler(handler)

    lines = capsys.readouterr().err.splitlines()
    assert "hash ***" in lines
    assert not any("$2b$" in line for line in lines)


# --- settings ---

def test_file_has_its_own_level(log_to, capsys):
    read_log = log_to(level="DEBUG", filelevel="WARNING")
    logging.getLogger("anything").debug("small")
    logging.getLogger("anything").warning("big")

    assert messages(read_log()) == ["WARNING - big"]
    assert "small" in capsys.readouterr().err


def test_full_file_is_rotated(log_to, tmp_path):
    log_to(file_max_megabytes=0.001, file_backups=2)
    for number in range(100): logging.getLogger("anything").info("line %s %s", number, "x" * 50)

    assert sorted(path.name for path in tmp_path.iterdir()) == ["log.log", "log.log.1", "log.log.2"]
    assert all(path.stat().st_size <= 1100 for path in tmp_path.iterdir())
    assert "line 99" in (tmp_path / "log.log").read_text()


def test_empty_filename_turns_the_file_off(log_to, tmp_path):
    log_to(filename="")
    logging.getLogger("anything").warning("big")

    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("value, expected", [("true", True), ("False", False), (True, True), (False, False)])
def test_is_enabled(value, expected):
    assert is_enabled("name", value) is expected


def test_is_enabled_rejects_other_values():
    with pytest.raises(ValueError, match="logger.hide_parameters must be true or false"):
        is_enabled("logger.hide_parameters", "no")
