from typing import Any

from pydantic import ConfigDict, field_validator

from .scheme_base import SchemeBase


class ResourceParam(SchemeBase):              
    description: str | None = None
    strict: bool = True
    maxvaluelength: int | None = None
    values: tuple[str, ...] = ()
    disabledvalues: tuple[str, ...] = ()  # known, but not allowed for new resources

    # values of resources are compared in upper case
    @field_validator("values", "disabledvalues")
    @classmethod
    def _upper(cls, values: tuple[str, ...]) -> tuple[str, ...]:
        return tuple(value.upper() for value in values)


