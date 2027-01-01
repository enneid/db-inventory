import re
from collections.abc import Iterable, Sequence

from fastapi import status

from app.errors import AppError
from app.models.resource import MAX_CODE_LENGTH
from app.schemes import DefinitionProblem, DefinitionRule, DepartmentDefinitions, ResourceParam, ResourceType

MAX_TYPE_CODE_LENGTH: int = 10
MAX_DEFINITION_NAME_LENGTH: int = 30  # of a type and of a parameter
ROOT_PARAM: str = "type"

# "/" separates the parts of the code of a resource, "#" and a space the parts of its params
IDENTIFIER: re.Pattern[str] = re.compile("[A-Za-z0-9_-]+")
PARAM_NAME: re.Pattern[str] = re.compile("[A-Za-z][A-Za-z0-9_-]*")
VALUE: re.Pattern[str] = re.compile("[^/#]+")
# strip() and trim() of the client do not agree about the characters added to \s
BLANK: re.Pattern[str] = re.compile(r"[\s\x1c-\x1f\x85\ufeff]*")


class InvalidDefinitions(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, problems: list[DefinitionProblem]) -> None:
        super().__init__(problems)
        self.problems = problems


class DefinitionsValidator:
    """Checks the definitions of a department: all of them, or one type or parameter.

    A path is relative to what is checked, and has only its first problem. Keep the rules the same as in
    web/services/definitions-validator.ts; both are tested with tests/fixtures/definitions_validation.json.
    """

    def validate(self, definitions: DepartmentDefinitions) -> list[DefinitionProblem]:
        types, parameters = definitions.types, definitions.parameters
        problems = [problem for index, type in enumerate(types) for problem in self._within(f"types.{index}", self.validate_type(type))]
        problems += [problem for name, param in parameters.items() for problem in self._within(f"parameters.{name}", self.validate_param(name, param))]
        problems += self._duplicates((f"types.{index}.code", type.code) for index, type in enumerate(types))
        problems += self._duplicates((f"types.{index}.name", type.name) for index, type in enumerate(types))
        problems += self._duplicates((f"parameters.{name}", name) for name in parameters)
        problems += [DefinitionProblem(path=f"types.{index}.required.{position}", rule=DefinitionRule.UNDEFINED_PARAM)
                     for index, type in enumerate(types) for position, name in enumerate(type.required) if name not in parameters]
        return self._first_of_each_path(problems)

    def validate_type(self, type: ResourceType) -> list[DefinitionProblem]:
        """Without the rules that need the other types or the parameters."""
        return self._first_of_each_path([
            *self._problem("code", self._broken_text_rule(type.code, IDENTIFIER, MAX_TYPE_CODE_LENGTH)),
            *self._problem("name", self._broken_text_rule(type.name, IDENTIFIER, MAX_DEFINITION_NAME_LENGTH)),
            *self._problem("minimalunit", self._broken_range_rule(type.minimalunit)),
            *self._required_problems(type.required),
        ])

    def validate_param(self, name: str, param: ResourceParam) -> list[DefinitionProblem]:
        """The path of a problem with the name is empty."""
        return self._first_of_each_path([
            *self._problem("", self._broken_name_rule(name)),
            *self._problem("maxvaluelength", self._broken_range_rule(param.maxvaluelength, MAX_CODE_LENGTH)),
            *self._problem("values", self._broken_choice_rule(param)),
            *self._value_problems("values", param.values, param.maxvaluelength),
            *self._value_problems("disabledvalues", param.disabledvalues, param.maxvaluelength),
        ])

    def _required_problems(self, required: Sequence[str]) -> list[DefinitionProblem]:
        paths = [(f"required.{index}", name) for index, name in enumerate(required)]
        empty = [DefinitionProblem(path=path, rule=DefinitionRule.REQUIRED) for path, name in paths if BLANK.fullmatch(name)]
        return empty + self._duplicates(paths)

    def _value_problems(self, field: str, values: Sequence[str], max_length: int | None) -> list[DefinitionProblem]:
        paths = [(f"{field}.{index}", value) for index, value in enumerate(values)]
        broken = [problem for path, value in paths for problem in self._problem(path, self._broken_text_rule(value, VALUE, max_length))]
        return broken + self._duplicates(paths)

    def _broken_name_rule(self, name: str) -> DefinitionRule | None:
        if name.lower() == ROOT_PARAM: return DefinitionRule.RESERVED
        return self._broken_text_rule(name, PARAM_NAME, MAX_DEFINITION_NAME_LENGTH)

    def _broken_text_rule(self, value: str, allowed: re.Pattern[str], max_length: int | None) -> DefinitionRule | None:
        if BLANK.fullmatch(value): return DefinitionRule.REQUIRED
        if not allowed.fullmatch(value): return DefinitionRule.INVALID_CHARACTERS
        if max_length is not None and len(value) > max_length: return DefinitionRule.TOO_LONG
        return None

    def _broken_range_rule(self, value: int | None, highest: int | None = None) -> DefinitionRule | None:
        if value is None: return None
        return DefinitionRule.OUT_OF_RANGE if value < 1 or (highest is not None and value > highest) else None

    def _broken_choice_rule(self, param: ResourceParam) -> DefinitionRule | None:
        if param.strict and not set(param.values) - set(param.disabledvalues): return DefinitionRule.NO_VALUES
        return None

    def _duplicates(self, texts: Iterable[tuple[str, str]]) -> list[DefinitionProblem]:
        """Of (path, text); the first one of the same texts is correct."""
        seen: set[str] = set()
        problems: list[DefinitionProblem] = []
        for path, text in texts:
            if text.upper() in seen: problems.append(DefinitionProblem(path=path, rule=DefinitionRule.DUPLICATE))
            seen.add(text.upper())
        return problems

    def _problem(self, path: str, rule: DefinitionRule | None) -> list[DefinitionProblem]:
        return [DefinitionProblem(path=path, rule=rule)] if rule else []

    def _within(self, prefix: str, problems: list[DefinitionProblem]) -> list[DefinitionProblem]:
        return [DefinitionProblem(path=f"{prefix}.{problem.path}" if problem.path else prefix, rule=problem.rule) for problem in problems]

    def _first_of_each_path(self, problems: list[DefinitionProblem]) -> list[DefinitionProblem]:
        first: dict[str, DefinitionProblem] = {}
        for problem in problems: first.setdefault(problem.path, problem)
        return list(first.values())
