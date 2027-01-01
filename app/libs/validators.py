"""Simple validators with parameters, for the fields of schemes: Annotated[str, AfterValidator(max_bytes(72))].

Each returns a function that gives the value back or raises ValueError, which FastAPI turns into 422.
The client has the same ones, where it needs them, in web/libs/validators.ts.
Use them in Annotated and not in @field_validator: the scheme for updates (__partial_scheme__) copies only Annotated.
"""
import re
from collections.abc import Callable

from pydantic import BaseModel, ValidationError

type TextValidator = Callable[[str], str]

# PostgreSQL does not save NUL. Half of a surrogate pair is correct in JSON ("\ud83d"), but can not be written as UTF-8:
# not in a query, not in an answer.
UNSAVABLE: re.Pattern[str] = re.compile("[\0\ud800-\udfff]")


def max_bytes(limit: int) -> TextValidator:
    """For limits in bytes, not characters: "ą" takes two."""
    def validate(value: str) -> str:
        if len(value.encode()) > limit: raise ValueError(f"can not be longer than {limit} bytes")
        return value
    return validate


def without(characters: re.Pattern[str]) -> TextValidator:
    def validate(value: str) -> str:
        found = characters.search(value)
        if found: raise ValueError(f"can not contain {found[0]!r}")
        return value
    return validate


def everywhere(validate_text: TextValidator) -> Callable[[dict], dict]:
    """Checks all texts of a JSON object, the keys too."""
    def validate(value: dict) -> dict:
        # a list of what is left and not recursion: the request decides how deep it goes
        left: list[object] = [value]
        while left:
            item = left.pop()
            if isinstance(item, str): validate_text(item)
            elif isinstance(item, dict): left.extend([*item.keys(), *item.values()])
            elif isinstance(item, list): left.extend(item)
        return value
    return validate


def max_depth(limit: int) -> Callable[[dict], dict]:
    """How many objects and lists can be inside each other: a very deep one is saved, but can not be written in an answer."""
    def validate(value: dict) -> dict:
        level: list[object] = [value]
        for _ in range(limit):
            level = [inner for item in level for inner in (item.values() if isinstance(item, dict) else item) if isinstance(inner, (dict, list))]
            if not level: return value
        raise ValueError(f"can not have more than {limit} levels")
    return validate


def readable_as(scheme: type[BaseModel]) -> Callable[[dict], dict]:
    """The scheme has to accept the JSON object, which itself stays as it was."""
    def validate(value: dict) -> dict:
        try:
            scheme.model_validate(value)
        except ValidationError as error:
            # Only the first problem and without the value. The path has keys from the request, so it can be long.
            problem = error.errors(include_url=False, include_context=False, include_input=False)[0]
            raise ValueError(f"{'.'.join(map(str, problem['loc']))[:200]}: {problem['msg']}") from None
        return value
    return validate


def upper(value: object) -> object:
    """Before an enum: small letters are accepted too."""
    return value.upper() if isinstance(value, str) else value
