import json
from pathlib import Path

import pytest
from pyaml_env import parse_config

from app.schemes import DefinitionProblem, DepartmentDefinitions, ResourceParam, ResourceType
from app.services.definitions_validator import DefinitionsValidator

type Case = dict[str, object]

ROOT: Path = Path(__file__).parents[2]
# The client runs the same cases: web/tests/services/definitions-validator.test.ts
# A case has only what differs from the correct type and parameter in "base".
FIXTURE: dict = json.loads((ROOT / "tests/fixtures/definitions_validation.json").read_text())
TYPE: dict = FIXTURE["base"]["type"]
PARAM: dict = FIXTURE["base"]["param"]
SEED: list[dict] = parse_config(str(ROOT / "config/seed.yml"))["inventory"]["departments"]

validator = DefinitionsValidator()


def cases(group: str) -> pytest.MarkDecorator:
    return pytest.mark.parametrize("case", [pytest.param(case, id=case["name"]) for case in FIXTURE[group]])


def dump(problems: list[DefinitionProblem]) -> list[dict]:
    return [problem.model_dump() for problem in problems]


@cases("type")
def test_validate_type(case: Case) -> None:
    assert dump(validator.validate_type(ResourceType.model_validate(TYPE | case["changes"]))) == case["problems"]


@cases("param")
def test_validate_param(case: Case) -> None:
    assert dump(validator.validate_param(case["param"], ResourceParam.model_validate(PARAM | case["changes"]))) == case["problems"]


@cases("definitions")
def test_validate(case: Case) -> None:
    definitions = DepartmentDefinitions.model_validate({
        "types": [TYPE | changes for changes in case["types"]],
        "parameters": {name: PARAM | changes for name, changes in case["parameters"].items()},
    })
    assert dump(validator.validate(definitions)) == case["problems"]


def test_base_has_the_shape_of_the_api() -> None:
    assert ResourceType.model_validate(TYPE).model_dump(mode="json") == TYPE
    assert ResourceParam.model_validate(PARAM).model_dump(mode="json") == PARAM


@pytest.mark.parametrize("department", SEED, ids=lambda department: department["code"])
def test_seed_is_correct(department: dict) -> None:
    assert validator.validate(DepartmentDefinitions.model_validate(department.get("definitions", {}))) == []


def test_values_are_read_in_upper_case() -> None:
    param = ResourceParam(values=("cedar",), disabledvalues=("Beech",))
    assert (param.values, param.disabledvalues) == (("CEDAR",), ("BEECH",))
