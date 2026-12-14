import typing
from pydantic import ConfigDict
from .scheme_base import SchemeBase, TimestampScheme


class EntryBase(SchemeBase):
    id: typing.Optional[int] = None
    resource_code: str
    resource_id: typing.Optional[int] = None
    department_code: str
    department_id: typing.Optional[int] = None
    username: str
    user_id: typing.Optional[int] = None
    operation: str
    message: str
    amount: int

class Entry(EntryBase, TimestampScheme):
    model_config = ConfigDict(from_attributes=True)

