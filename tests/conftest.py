import os

# before the application is imported: tests do not write to the log of the API
os.environ["DB_INVENTORY_LOG_FILE"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api import app
from app.authentication import get_current_user
from app.models.user import User
from app.setup.database import db_session, engine


def make_user(role: str, department_id: int | None = None) -> User:
    return User(username=f"test_{role}", role=role, department_id=department_id, active=True)


@pytest.fixture
def login_as():
    def _login_as(role: str, department_id: int | None = None) -> TestClient:
        user = make_user(role, department_id)
        app.dependency_overrides[get_current_user] = lambda: user
        return TestClient(app, raise_server_exceptions=True)

    yield _login_as
    app.dependency_overrides.clear()


@pytest.fixture
def db():
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, autoflush=False, join_transaction_mode="create_savepoint")
    app.dependency_overrides[db_session] = lambda: session

    yield session

    app.dependency_overrides.pop(db_session, None)
    session.close()
    transaction.rollback()
    connection.close()
