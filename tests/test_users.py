import pytest
from fastapi.testclient import TestClient

from app.api import app
from app.authentication import create_access_token
from app.libs.crypto import create_hash, verify_hash
from app.models.user import User


def add_user(db, username: str, role: str) -> User:
    user = User(username=username, role=role, encrypted_password=create_hash("secret"), active=True)
    db.add(user)
    db.commit()
    return user


# login_as uses a user without an id, and here the id of the current user matters
def client_of(user: User) -> TestClient:
    return TestClient(app, headers={"Authorization": f"Bearer {create_access_token(user)}"})


@pytest.fixture
def admin(db) -> User:
    return add_user(db, "usr_admin", "ADMIN")


@pytest.fixture
def other(db) -> User:
    return add_user(db, "usr_other", "ADMIN")


# --- an admin can not lose the access ---------------------------------------

def test_admin_can_not_delete_own_account(db, admin):
    response = client_of(admin).delete(f"/users/{admin.id}")

    assert response.status_code == 403
    assert response.json() == {"detail": "you can not delete your own account"}
    assert db.get(User, admin.id) is not None


@pytest.mark.parametrize("role", ["USER", "SUPERVISOR", "", "anything"])
def test_admin_can_not_change_own_role(db, admin, role):
    response = client_of(admin).put(f"/users/{admin.id}", json={"role": role, "username": "usr_changed"})

    assert response.status_code == 403
    db.refresh(admin)
    # nothing is saved, not only the role
    assert (admin.role, admin.username) == ("ADMIN", "USR_ADMIN")


# the edit form always sends the role
@pytest.mark.parametrize("role", ["ADMIN", "admin"])
def test_admin_can_change_own_other_fields(admin, role):
    response = client_of(admin).put(f"/users/{admin.id}", json={"role": role, "username": "usr_changed"})

    assert response.status_code == 200
    assert (response.json()["role"], response.json()["username"]) == ("ADMIN", "USR_CHANGED")


def test_admin_can_change_and_delete_others(db, admin, other):
    client = client_of(admin)
    other_id = other.id

    assert client.put(f"/users/{other_id}", json={"role": "USER"}).json()["role"] == "USER"
    assert client.delete(f"/users/{other_id}").status_code == 200
    assert client.get(f"/users/{other_id}").status_code == 404


# --- PUT /users/{id}/change_password ----------------------------------------

def change_password(client, user_id: int, new="new secret", old="secret"):
    return client.put(f"/users/{user_id}/change_password", json={"new_password": new, "old_password": old})


@pytest.mark.parametrize("role", ["ADMIN", "SUPERVISOR", "USER"])
def test_change_own_password(db, role):
    user = add_user(db, "usr_password", role)

    assert change_password(client_of(user), user.id).status_code == 200
    db.refresh(user)
    assert verify_hash("new secret", user.encrypted_password)


@pytest.mark.parametrize("old", ["wrong", "", None])
def test_change_password_needs_the_old_one(db, admin, old):
    assert change_password(client_of(admin), admin.id, old=old).status_code == 400
    db.refresh(admin)
    assert verify_hash("secret", admin.encrypted_password)


# with no old password, and a wrong one does not matter
@pytest.mark.parametrize("old", [None, "wrong"])
def test_admin_changes_password_of_another_user(db, admin, other, old):
    assert change_password(client_of(admin), other.id, old=old).status_code == 200
    db.refresh(other)
    db.refresh(admin)
    assert verify_hash("new secret", other.encrypted_password)
    assert verify_hash("secret", admin.encrypted_password)


# the old password of the other user does not help
@pytest.mark.parametrize("role", ["SUPERVISOR", "USER"])
def test_only_admin_changes_password_of_another_user(db, other, role):
    user = add_user(db, "usr_password", role)

    assert change_password(client_of(user), other.id).status_code == 403
    db.refresh(other)
    assert verify_hash("secret", other.encrypted_password)


def test_change_password_of_missing_user(admin):
    assert change_password(client_of(admin), 0).status_code == 404


@pytest.mark.parametrize("new, status", [("", 422), ("x" * 72, 200), ("x" * 73, 422), ("ą" * 37, 422)])
def test_new_password_length(admin, new, status):
    assert change_password(client_of(admin), admin.id, new=new).status_code == status
