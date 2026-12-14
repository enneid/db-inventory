"""Interactive console with the app context loaded (like `rails console`).

Usage, from the db-inventory/ directory:

    pipenv run python -i console.py              # changes are saved when committed
    pipenv run python -i console.py --sandbox    # every change is rolled back on exit
    pipenv run python -i console.py --pyrepl     # use the new 3.13+ REPL

By default the classic (readline) REPL is used: the new one misplaces the
cursor in some terminals, e.g. the VS Code terminal in this devcontainer.
"""
import atexit
import os
import sys

if "--pyrepl" not in sys.argv:
    # Read by Python when the interactive prompt starts, i.e. after this script.
    os.environ["PYTHON_BASIC_REPL"] = "1"

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models, schemes
from app.cruds import DepartmentsCruds, EntryCruds, ResourceCruds, UserCruds
from app.cruds.base_cruds import BaseCruds
from app.models import Department, Entry, Resource, User
from app.models.resource import ResourceOperation
from app.setup.database import create_session, engine

SANDBOX = "--sandbox" in sys.argv

if SANDBOX:
    # Like `rails console --sandbox`: the session runs inside an outer
    # transaction, its commits become savepoints, and the outer transaction
    # is rolled back when the console exits.
    _connection = engine.connect()
    _transaction = _connection.begin()
    db = Session(bind=_connection, autoflush=False, join_transaction_mode="create_savepoint")

    @atexit.register
    def _discard_changes():
        db.close()
        _transaction.rollback()
        _connection.close()
        print("SANDBOX: all changes rolled back.")
else:
    db = create_session()
    atexit.register(db.close)

try:
    admin = db.scalar(select(User).where(User.username == "ADMIN"))
except Exception as error:
    db.rollback()
    admin = None
    print(f"! Could not load the ADMIN user: {error.__class__.__name__}: {error}")


def cruds[C: BaseCruds](cls: type[C], record_id: int | None = None) -> C:
    """Create a CRUD service bound to this console's session and user."""
    return cls(db, current_user=admin, record_id=record_id)


print(
    "Loaded: db, admin, select, func, models, schemes,\n"
    "        Department, Entry, Resource, User, ResourceOperation,\n"
    "        DepartmentsCruds, EntryCruds, ResourceCruds, UserCruds,\n"
    "        cruds(ResourceCruds, 1)"
)
if SANDBOX:
    print("SANDBOX: changes are rolled back on exit, even after db.commit().")
