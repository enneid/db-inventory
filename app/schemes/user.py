import typing
from pydantic import ConfigDict

from .fields import JsonObject, Name, Password, RoleName
from .scheme_base import SchemeBase,TimestampScheme


class UserBase(SchemeBase):
    id: typing.Optional[int] = None
    username: str
    role: str
    jsondata: dict
    department_id: typing.Optional[int] = None


class UserChange(UserBase):
    """UserBase only reads, so it accepts also what was saved before these rules."""
    username: Name
    role: RoleName
    jsondata: JsonObject


class UserCreate(UserChange):
    password: Password


class UserPasswordChange(SchemeBase):
    id: typing.Optional[int] = None
    new_password: Password
    old_password: typing.Optional[str] = None


class User(UserBase, TimestampScheme):
    department_code: typing.Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class UserSession(User):
    """The logged in user and the time after which the client has to refresh the session."""
    # seconds, not a date: the clock of the client may be wrong
    expires_in: int
