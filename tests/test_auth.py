from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app import authentication
from app.api import app
from app.authentication import ACCESS_COOKIE, REFRESH_COOKIE, create_access_token, create_refresh_token, create_token
from app.libs.crypto import create_hash
from app.models.user import User

ORIGIN = "http://localhost:15173"


@pytest.fixture
def user(db):
    user = User(username="auth_test", role="ADMIN", encrypted_password=create_hash("secret"), active=True)
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def client(user):
    return TestClient(app)


def log_in(client, password="secret"):
    return client.post("/auth/login", json={"username": "auth_test", "password": password})


def cookie_flags(response) -> dict[str, str]:
    return {header.split("=")[0]: header.lower() for header in response.headers.get_list("set-cookie")}


def test_login_opens_session(client):
    response = log_in(client)

    assert response.status_code == 200
    assert response.json()["username"] == "AUTH_TEST"
    assert "token" not in response.text and "password" not in response.text
    # the user has no department
    assert client.get("/users/me/").json()["department_id"] is None


def test_login_rejects_wrong_password(client):
    response = log_in(client, "wrong")

    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert client.get("/users/me/").status_code == 401


@pytest.mark.parametrize("httponly", [True, False])
@pytest.mark.parametrize("secure", [True, False])
def test_cookie_flags_follow_settings(client, monkeypatch, httponly, secure):
    monkeypatch.setattr(authentication, "COOKIE_HTTPONLY", httponly)
    monkeypatch.setattr(authentication, "COOKIE_SECURE", secure)
    flags = cookie_flags(log_in(client))

    assert ("httponly" in flags[ACCESS_COOKIE]) == httponly
    assert "httponly" in flags[REFRESH_COOKIE]
    assert "path=/auth" in flags[REFRESH_COOKIE]
    for cookie in flags.values():
        assert ("secure" in cookie) == secure
        assert "samesite=strict" in cookie


def test_refresh_renews_expired_access_token(client, user):
    log_in(client)
    client.cookies.set(ACCESS_COOKIE, create_token(user, "access", timedelta(seconds=-1)), domain="testserver.local", path="/")
    assert client.get("/users/me/").status_code == 401

    assert client.post("/auth/refresh").status_code == 200
    assert client.get("/users/me/").status_code == 200


def test_session_says_when_to_refresh(client):
    lifetime = int(authentication.ACCESS_TOKEN_LIFETIME.total_seconds())
    session, refreshed = log_in(client).json(), client.post("/auth/refresh").json()

    assert (session["username"], session["expires_in"]) == ("AUTH_TEST", lifetime)
    assert refreshed == session


def test_refresh_without_session(client):
    assert client.post("/auth/refresh").status_code == 401


def test_refresh_rejects_inactive_user(client, db, user):
    log_in(client)
    user.active = False
    db.commit()

    assert client.post("/auth/refresh").status_code == 401


def test_token_types_are_not_interchangeable(client, user):
    refresh_as_access = {"Authorization": f"Bearer {create_refresh_token(user)}"}
    assert client.get("/users/me/", headers=refresh_as_access).status_code == 401

    access_as_refresh = {"Cookie": f"{REFRESH_COOKIE}={create_access_token(user)}"}
    assert client.post("/auth/refresh", headers=access_as_refresh).status_code == 401


def test_logout_closes_session(client):
    log_in(client)

    assert client.post("/auth/logout").status_code == 204
    assert client.get("/users/me/").status_code == 401
    assert client.post("/auth/refresh").status_code == 401


def test_token_endpoint_still_gives_bearer_token(client):
    token = client.post("/token", data={"username": "auth_test", "password": "secret"}).json()["access_token"]
    assert client.get("/users/me/", headers={"Authorization": f"Bearer {token}"}).status_code == 200


@pytest.mark.parametrize("origin, allowed", [(ORIGIN, ORIGIN), ("https://evil.example", None)])
def test_cors_allows_only_known_origins(client, origin, allowed):
    assert client.get("/", headers={"Origin": origin}).headers.get("access-control-allow-origin") == allowed
