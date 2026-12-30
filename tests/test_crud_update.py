import pytest


@pytest.fixture
def admin(login_as, db):
    return login_as("ADMIN")


@pytest.fixture
def department(admin):
    body = {"name": "Update test", "code": "UPD", "definitions": {"types": []}}
    return admin.post("/departments/", json=body).json()


def test_update_changes_only_sent_fields(admin, department):
    response = admin.put(f"/departments/{department['id']}", json={"name": "Renamed"})

    assert response.status_code == 200
    assert response.json()["name"] == "RENAMED"
    record = admin.get(f"/departments/{department['id']}").json()
    assert (record["name"], record["code"], record["definitions"]) == ("RENAMED", "UPD", {"types": []})


def test_update_can_clear_a_field(admin, department):
    response = admin.put(f"/departments/{department['id']}", json={"definitions": None})

    assert response.status_code == 200
    assert response.json()["definitions"] is None


def test_update_ignores_id_in_body(admin, department):
    response = admin.put(f"/departments/{department['id']}", json={"id": 999999, "name": "Renamed"})

    assert response.json()["id"] == department["id"]


def test_update_rejects_null_in_required_field(admin, department):
    assert admin.put(f"/departments/{department['id']}", json={"name": None}).status_code == 422


def test_update_user_never_returns_or_sets_password(admin, department):
    body = {"username": "upd", "role": "USER", "jsondata": {}, "department_id": department["id"], "password": "secret"}
    user = admin.post("/users/", json=body).json()
    response = admin.put(f"/users/{user['id']}", json={"role": "SUPERVISOR", "encrypted_password": "x"})

    assert response.status_code == 200
    assert response.json()["role"] == "SUPERVISOR"
    assert not [key for key in user | response.json() if "password" in key]


@pytest.mark.parametrize("method, body", [("GET", None), ("PUT", {"name": "x"}), ("DELETE", None)])
def test_missing_record(admin, method, body):
    response = admin.request(method, "/departments/999999", json=body)

    assert response.status_code == 404
    assert response.json() == {"detail": "Department 999999 not found"}


def test_create_duplicate(admin, department):
    response = admin.post("/departments/", json={"name": "Other", "code": "upd"})

    assert response.status_code == 409
    assert response.json() == {"detail": "code UPD already exists"}


def test_update_to_duplicate(admin, department):
    other = admin.post("/departments/", json={"name": "Other", "code": "OTH"}).json()
    response = admin.put(f"/departments/{other['id']}", json={"name": "Update test"})

    assert response.status_code == 409
    assert response.json() == {"detail": "name UPDATE TEST already exists"}
