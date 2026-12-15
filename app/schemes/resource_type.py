from pydantic import ConfigDict, field_validator

from .scheme_base import SchemeBase


class ResourceType(SchemeBase):
    """A kind of resource in a department, e.g. softwood.

    The type is the base parameter of every resource: it decides which other
    parameters (`required`) the resource has. Their order in `required` is
    their order in the resource's params string.
    """
    model_config = ConfigDict(frozen=True)

    code: str                       # e.g. "SW"; first part of the params string
    name: str
    description: str | None = None
    required: tuple[str, ...] = ()  # names of parameters from DepartmentDefinitions.parameters
    unit: str | None = None         # unit of the resource amount, e.g. "cm"
    minimalunit: int | None = None  # smallest amount handed out, in `unit`
    disposable: bool = True         # used up (wood, glue) or returned (tools)

    @field_validator("code")
    @classmethod
    def _upper(cls, value: str) -> str:
        return value.upper()
