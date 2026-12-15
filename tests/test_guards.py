import re

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import app
from app.authentication import get_current_user
from app.errors import register_error_handlers
from app.roles import AdminRole, SupervisorRole, DepartmentUserRole, BaseRole
from app.routes.__define_crud_router__ import require_guard, no_department, __guard_for
from tests.conftest import make_user


# --- require_guard na małej aplikacji: rola x user x department_id ---------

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

CASES = [
    # role,              user,    department_id z requestu, dozwolone
    (AdminRole,          ADMIN,   None, True),
    (AdminRole,          SUPER_1, 1,    False),
    (AdminRole,          USER_1,  1,    False),

    (SupervisorRole,     ADMIN,   None, True),
    (SupervisorRole,     SUPER_1, 1,    True),
    (SupervisorRole,     SUPER_1, 2,    False),
    (SupervisorRole,     SUPER_1, None, False),
    (SupervisorRole,     USER_1,  1,    False),

    (DepartmentUserRole, ADMIN,   2,    True),
    (DepartmentUserRole, SUPER_1, 1,    True),
    (DepartmentUserRole, USER_1,  1,    True),
    (DepartmentUserRole, USER_1,  2,    False),
    (DepartmentUserRole, USER_1,  None, False),
    (DepartmentUserRole, GUEST,   1,    False),

    (BaseRole,           GUEST,   None, True),
    (BaseRole,           USER_1,  2,    True),
]


@pytest.mark.parametrize("role, user, department_id, allowed", CASES)
def test_require_guard(role, user, department_id, allowed):
    mini = guarded_app(role)
    mini.dependency_overrides[get_current_user] = lambda: make_user(*user)
    params = {} if department_id is None else {"department_id": department_id}

    response = TestClient(mini).get("/check", params=params)

    assert response.status_code == (200 if allowed else 403)


# --- __guard_for: wybór roli i źródła z mapy ------------------------------

@pytest.fixture
def guard_calls(monkeypatch):
    """Zamiast budować guarda zapisuje, z jaką rolą i źródłem wywołano require_guard."""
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


# --- prawdziwa aplikacja: trasy z __define_crud_router__ ------------------

CRUD_ENDPOINTS = {"get_items", "count_items", "create_item", "read_item", "delete_item", "update_item"}

CRUD_ROUTES = sorted(
    (method.upper(), path)
    for path, operations in app.openapi()["paths"].items()
    for method, operation in operations.items()
    if operation["operationId"].startswith(tuple(CRUD_ENDPOINTS))
    and re.fullmatch(r"/\w+/(count|\{id\})?", path)  # tylko ścieżki z __define_crud_router__
)


@pytest.mark.parametrize("method, path", CRUD_ROUTES)
@pytest.mark.parametrize("user", [SUPER_1, USER_1, GUEST])
def test_crud_routes_deny_non_admin(login_as, user, method, path):
    client = login_as(*user)
    response = client.request(method, path.replace("{id}", "1"))
    assert response.status_code == 403


@pytest.mark.parametrize("method, path", [("GET", "/departments/"), ("GET", "/users/")])
def test_crud_routes_allow_admin(login_as, method, path):
    """Czyta z bazy (tylko odczyt) – wymaga działającego PostgreSQL."""
    client = login_as(*ADMIN)
    assert client.request(method, path).status_code == 200
