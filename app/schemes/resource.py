import typing
from pydantic import ConfigDict, Field
from .fields import Amount, Text
from .resource_status import ResourceStatus
from .scheme_base import SchemeBase, TimestampScheme


class ResourceBase(SchemeBase):
    id: typing.Optional[int] = None
    code: str
    params: str
    amount: int
    # none after its department is deleted
    department_id: typing.Optional[int] = None

class ResourceCreate(SchemeBase):
    amount: Amount
    department_id: int
    params: typing.Dict[Text, Text]
    description: typing.Optional[Text] = Field(None, max_length=500)

class ResourceChange(SchemeBase):
    """The rest can not be updated: the parameters make the code, and the amount changes only with operations."""
    description: typing.Optional[Text] = Field(None, max_length=500)
    status: ResourceStatus
        

class Resource(ResourceBase, TimestampScheme):
    department_code: typing.Optional[str] = None
    description: typing.Optional[str] = None
    status: ResourceStatus

    model_config = ConfigDict(from_attributes=True)