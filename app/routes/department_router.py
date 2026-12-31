import typing
from fastapi import Depends
from pydantic import BaseModel
from app.cruds.departments_cruds import DepartmentsCruds
from app.schemes.department import Department, DepartmentChange, DepartmentDefinitions
from app.roles import SupervisorRole
from .__define_crud_router__ import __define_crud_router__, create_cruds_dependency, require_guard

class IndexParams(BaseModel):
    department_id: typing.Optional[int] = None

cruds_dependency = create_cruds_dependency(DepartmentsCruds)

def path_department(id: int) -> int:
    return id

department_router = __define_crud_router__("departments", DepartmentsCruds, IndexParams, Department, DepartmentChange, cruds_dependecy=cruds_dependency)


# Not only for admins: supervisors create resources in their department and need its types and parameters.
@department_router.get("/{id}/definitions", response_model=DepartmentDefinitions, dependencies=[require_guard(SupervisorRole, path_department)])
def read_definitions(cruds: DepartmentsCruds = Depends(cruds_dependency)):
    return cruds.definitions()
