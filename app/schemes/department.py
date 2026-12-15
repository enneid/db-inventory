
import typing

from pydantic import ConfigDict, model_validator
from .scheme_base import SchemeBase,TimestampScheme


class DepartmentBase(SchemeBase):
    id: typing.Optional[int] = None
    name: str
    code: str
    definitions: typing.Optional[dict] = None

class Department(DepartmentBase, TimestampScheme):
    model_config = ConfigDict(from_attributes=True)
