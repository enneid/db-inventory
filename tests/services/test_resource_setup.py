import json
from pathlib import Path

import pytest

from app import schemes
from app.models import Department, Resource
from app.services.resource_setup import InvalidResourceParam, ResourceSetup

# The client runs the same cases: web/tests/services/resource-validator.test.ts
FIXTURE = json.loads((Path(__file__).parents[1] / "fixtures/resource_validation.json").read_text())
DEFINITIONS = FIXTURE["definitions"]
CASES = [
    pytest.param(case["params"], case["problems"], id=f"{group}: {case['name']}")
    for group, cases in FIXTURE["groups"].items() for case in cases
]


def validate(params: dict[str, str]) -> list[dict]:
    setup = ResourceSetup(Department(name="test", code="TST", jsondata={"definitions": DEFINITIONS}), Resource())
    try:
        setup.validate_params(setup.determine_type(params), params)
    except InvalidResourceParam as error:
        return [problem.model_dump() for problem in error.problems]
    return []


@pytest.mark.parametrize("params, problems", CASES)
def test_validate(params, problems):
    assert validate(params) == problems


def test_fixture_has_the_shape_of_the_api():
    """The client gets definitions from the API, so the fixture must have all their fields."""
    assert schemes.DepartmentDefinitions.model_validate(DEFINITIONS).model_dump(mode="json") == DEFINITIONS
