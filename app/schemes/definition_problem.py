from enum import StrEnum

from .scheme_base import SchemeBase


class DefinitionRule(StrEnum):
    """What is wrong with the definitions of a department. The client has the same codes (web/services/definitions-validator.ts)."""
    REQUIRED = "required"
    TOO_LONG = "tooLong"
    INVALID_CHARACTERS = "invalidCharacters"
    OUT_OF_RANGE = "outOfRange"
    DUPLICATE = "duplicate"             # also when only the size of the letters differs
    RESERVED = "reserved"               # a parameter named like the root one, "type"
    NO_VALUES = "noValues"              # strict, but no value can be chosen
    UNDEFINED_PARAM = "undefinedParam"  # required by a type, but missing in the parameters


class DefinitionProblem(SchemeBase):
    path: str  # "types.0.code", "parameters.species.values.1"; "parameters.species" is the name of the parameter
    rule: DefinitionRule
