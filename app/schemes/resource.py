import typing
from pydantic import ConfigDict, Field
from .resource_status import ResourceStatus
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
    description: typing.Optional[str] = Field(None, max_length=500)

class ResourceChange(SchemeBase):
    """The rest can not be updated: the parameters make the code, and the amount changes only with operations."""
    description: typing.Optional[str] = Field(None, max_length=500)
    status: ResourceStatus
        

class Resource(ResourceBase, TimestampScheme):
    department_code: typing.Optional[str] = None
    description: typing.Optional[str] = None
    status: ResourceStatus

    model_config = ConfigDict(from_attributes=True)