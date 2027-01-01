
import typing

from pydantic import AfterValidator, ConfigDict
from app.libs.validators import readable_as
from .fields import JsonObject, Name
from .resource_param import ResourceParam
from .resource_type import ResourceType
from .scheme_base import SchemeBase,TimestampScheme


class DepartmentDefinitions(SchemeBase):
    """What resources of the department can look like: their types and the parameters the types use."""
    types: list[ResourceType] = []
    parameters: dict[str, ResourceParam] = {}


# Only the shape, so that what is saved can be read; the rules are in app/services/definitions_validator.py.
# The dict is saved as it was sent.
Definitions = typing.Annotated[JsonObject, AfterValidator(readable_as(DepartmentDefinitions))]


class DepartmentBase(SchemeBase):
    id: typing.Optional[int] = None
    name: str
    code: str
    definitions: typing.Optional[dict] = None

class DepartmentChange(DepartmentBase):
    """DepartmentBase only reads, so it accepts also what was saved before these rules."""
    name: Name
    code: Name
    definitions: Definitions | None = None

class Department(DepartmentBase, TimestampScheme):
    model_config = ConfigDict(from_attributes=True)
