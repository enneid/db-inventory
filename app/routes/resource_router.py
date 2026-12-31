import typing
from fastapi import Depends, Query
from pydantic import BaseModel, Field
from app.models.resource import ResourceOperation
from app.schemes.fields import Amount, Text
from app.schemes.resource import Resource, ResourceBase, ResourceCreate
from app.cruds import ResourceCruds
from app.roles import DepartmentUserRole, SupervisorRole, AdminRole
from .__define_crud_router__ import __define_crud_router__, create_cruds_dependency, require_guard

class IndexParams(BaseModel):
    department_id: int | None = None
    # fuzzy, in the code and params
    search: typing.Annotated[Text | None, Query(max_length=100)] = None

class ResourceOperationParms(BaseModel):
    amount: Amount
    message: typing.Optional[Text] = Field(None, max_length=500)

cruds_dependency = create_cruds_dependency(ResourceCruds)

def resource_department(cruds = Depends(cruds_dependency)) -> int | None:
    return cruds.record.department_id

def param_department_id(department_id: int | None = None):
    return department_id

# The guard must check the department from the body, the one the resource is created in.
# The argument has to be named like in create_item: otherwise FastAPI expects two separate bodies.
def created_department(params: ResourceCreate) -> int:
    return params.department_id


guards = {
    "default": (DepartmentUserRole, resource_department),
    "index": (DepartmentUserRole, param_department_id),
    "create": (SupervisorRole, created_department),
    "update": (SupervisorRole, resource_department),
    "delete": (SupervisorRole, resource_department),
}
action_guard =require_guard(DepartmentUserRole, resource_department)
# overwrites the amount, so department users can not do it
set_guard = require_guard(SupervisorRole, resource_department)

resource_router = __define_crud_router__("resources", ResourceCruds, IndexParams, Resource, ResourceCreate, roles=guards, cruds_dependecy=cruds_dependency)


@resource_router.put("/{id}/push", response_model=Resource, dependencies=[action_guard])
def push_item(params: ResourceOperationParms, cruds: ResourceCruds=Depends(cruds_dependency)):
    return cruds.make_operation(ResourceOperation.PUSH, params.amount, message=params.message)

@resource_router.put("/{id}/pop", response_model=Resource, dependencies=[action_guard])
def pop_item(params: ResourceOperationParms, cruds: ResourceCruds=Depends(cruds_dependency)):
    return cruds.make_operation(ResourceOperation.POP, params.amount, message=params.message)

@resource_router.put("/{id}/set", response_model=Resource, dependencies=[set_guard])
def set_item(params: ResourceOperationParms, cruds: ResourceCruds=Depends(cruds_dependency)):
    return cruds.make_operation(ResourceOperation.SET, params.amount, message=params.message)
