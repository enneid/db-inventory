
import typing

from pydantic import ConfigDict, model_validator
from .fields import Name
from .resource_param import ResourceParam
from .resource_type import ResourceType
from .scheme_base import SchemeBase,TimestampScheme


class DepartmentBase(SchemeBase):
    id: typing.Optional[int] = None
    name: str
    code: str
    definitions: typing.Optional[dict] = None

class DepartmentChange(DepartmentBase):
    """DepartmentBase only reads, so it accepts also what was saved before these rules."""
    name: Name
    code: Name

class Department(DepartmentBase, TimestampScheme):
    model_config = ConfigDict(from_attributes=True)


class DepartmentDefinitions(SchemeBase):
    """What resources of the department can look like: their types and the parameters the types use."""
    types: list[ResourceType] = []
    parameters: dict[str, ResourceParam] = {}
