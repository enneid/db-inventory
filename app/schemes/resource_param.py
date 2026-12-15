from .scheme_base import SchemeBase


class ResourceParam(SchemeBase):
    prefix: str = ""                 # put before the value in the params string, e.g. "DIM"
    description: str | None = None
    strict: bool = True
    maxvaluelength: int | None = None
    values: tuple[str, ...] = ()
    disabledvalues: tuple[str, ...] = ()  # known, but not allowed for new resources


