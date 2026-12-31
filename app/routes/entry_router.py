import typing
from fastapi import Query
from pydantic import BaseModel
from app.cruds.entry_cruds import EntryCruds
from app.models.resource import ResourceOperation
from app.roles import SupervisorRole
from app.schemes.entry import EntryBase, Entry
from app.schemes.fields import Text
from .__define_crud_router__ import __define_crud_router__

class IndexParams(BaseModel):
    department_id: int | None = None
    resource_id: int | None = None
    user_id: int | None = None
    operation: ResourceOperation | None = None
    # fuzzy, in the resource code and username
    search: typing.Annotated[Text | None, Query(max_length=100)] = None

def param_department_id(department_id: int | None = None) -> int | None:
    return department_id

def param_user_id(user_id: int | None = None) -> int | None:
    return user_id

# Supervisors read the history of their department, everybody their own entries. The filters are joined with AND,
# so the one that gives access can not be widened by the others. The rest is for admins only.
guards = {"index": (SupervisorRole, param_department_id, param_user_id)}

# entries are the audit log: only ResourceCruds writes them, and nobody changes them
entry_router = __define_crud_router__("entries", EntryCruds, IndexParams, Entry, EntryBase, exclude=["create", "update", "delete"], roles=guards)
