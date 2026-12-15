from typing import Any

from pydantic import ConfigDict, field_validator, model_validator

from .scheme_base import SchemeBase


class ResourceParam(SchemeBase):              
    description: str | None = None
    strict: bool = True
    maxvaluelength: int | None = None
    values: tuple[str, ...] = ()
    disabledvalues: tuple[str, ...] = ()  # known, but not allowed for new resources


