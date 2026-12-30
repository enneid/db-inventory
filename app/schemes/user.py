import typing
from pydantic import BaseModel, ConfigDict, Field, field_validator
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
    new_password: str = Field(min_length=1)
    old_password: typing.Optional[str] = None

    @field_validator("new_password")
    @classmethod
    def _bcrypt_limit(cls, value: str) -> str:
        # bytes, not characters: "ą" takes two
        if len(value.encode()) > 72:
            raise ValueError("password can not be longer than 72 bytes")
        return value

class User(UserBase, TimestampScheme):
    department_code: typing.Optional[str] = None
    model_config = ConfigDict(from_attributes=True)