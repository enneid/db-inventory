import typing
from pydantic import ConfigDict, Field
from .scheme_base import SchemeBase, TimestampScheme


class ResourceBase(SchemeBase):
    id: typing.Optional[int] = None
    code: str
    params: str
    amount: int
    department_id: int

class ResourceCreate(SchemeBase):
    amount: int = Field(ge=0)
    department_id: int
    params: typing.Dict[str, str]
        

class Resource(ResourceBase, TimestampScheme):
    department_code: typing.Optional[str] = None

    model_config = ConfigDict(from_attributes=True)