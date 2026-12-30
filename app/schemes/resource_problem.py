from enum import StrEnum

from .scheme_base import SchemeBase


class ResourceRule(StrEnum):
    """What is wrong with a parameter. The client translates these codes (web/services/resource-validator.ts)."""
    REQUIRED = "required"
    UNKNOWN_TYPE = "unknownType"
    UNDEFINED_PARAM = "undefinedParam"  # required by the type, but missing in the department's definitions
    DISABLED = "disabled"
    NOT_IN_VALUES = "notInValues"
    TOO_LONG = "tooLong"
    NOT_ALLOWED = "notAllowed"
    NOT_FOUND = "notFound"              # the department itself


class ResourceProblem(SchemeBase):
    param: str
    rule: ResourceRule
