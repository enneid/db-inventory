import typing
from pydantic import BaseModel, ConfigDict
from datetime import  datetime

from .scheme_base import SchemeBase,TimestampScheme


class UserBase(SchemeBase):
    id: typing.Optional[int] = None
    username: str
    role: str
    jsondata: dict
    department_id: typing.Optional[int] = None
   
class UserCreate(UserBase):
    password: str


class UserPasswordChange(SchemeBase):
    id: typing.Optional[int] = None
    new_password: str
    old_password: typing.Optional[str] = None

class User(UserBase, TimestampScheme):
    department_code: typing.Optional[str] = None
    model_config = ConfigDict(from_attributes=True)