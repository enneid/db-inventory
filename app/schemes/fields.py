"""Types of the fields sent to the API. Only for writing: a scheme for reading has to accept every record that is already saved."""
from enum import StrEnum
from typing import Annotated

from pydantic import AfterValidator, BeforeValidator, Field, StringConstraints

from app.libs.crypto import MAX_PASSWORD_BYTES
from app.libs.validators import UNSAVABLE, everywhere, max_bytes, max_depth, upper, without

# of the columns: String(50) and Integer
MAX_NAME_LENGTH: int = 50
MAX_INTEGER: int = 2_147_483_647
MAX_JSON_DEPTH: int = 20


class UserRole(StrEnum):
    """The roles that have permissions in app/roles.py."""
    ADMIN = "ADMIN"
    SUPERVISOR = "SUPERVISOR"
    USER = "USER"


Text = Annotated[str, AfterValidator(without(UNSAVABLE))]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NAME_LENGTH), AfterValidator(without(UNSAVABLE))]
Password = Annotated[str, Field(min_length=1), AfterValidator(without(UNSAVABLE)), AfterValidator(max_bytes(MAX_PASSWORD_BYTES))]
JsonObject = Annotated[dict, AfterValidator(max_depth(MAX_JSON_DEPTH)), AfterValidator(everywhere(without(UNSAVABLE)))]
RoleName = Annotated[UserRole, BeforeValidator(upper)]
Amount = Annotated[int, Field(ge=0, le=MAX_INTEGER)]
