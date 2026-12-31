from app.models.department import Department
from app.models.resource import MAX_CODE_LENGTH, Resource
from app.schemes import ResourceParam, ResourceProblem, ResourceRule, ResourceType
from app.errors import AppError
from fastapi import status

class InvalidResourceParam(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, problems: list[ResourceProblem]):
        super().__init__(problems)
        self.problems = problems

class ResourceSetup:
    department: Department
    resource: Resource


    def __init__(self, department: Department, resource: Resource):
        self.department = department
        self.resource = resource

    def determine_type(self, params: dict[str, str]) -> ResourceType:
        if not params.get('type'): raise InvalidResourceParam([ResourceProblem(param='type', rule=ResourceRule.REQUIRED)])
        type = self.department.types().get(params['type'])
        if(type is None): raise InvalidResourceParam([ResourceProblem(param='type', rule=ResourceRule.UNKNOWN_TYPE)])
        return type

    def prepare_resource(self, type: ResourceType,  params: dict[str, str]):
        parts = []
        codes = []
        for k in type.required:
            parts.append(f"{k.upper()}#{params[k]}".upper())
            codes.append(params[k].upper())
        self.resource.params = " ".join([f"TYPE#{type.name.upper()}"]+parts)
        code: str = "/".join([self.department.code, type.code]+codes)
        # no single parameter is to blame, so the problem belongs to the type
        if len(code) > MAX_CODE_LENGTH: raise InvalidResourceParam([ResourceProblem(param='type', rule=ResourceRule.CODE_TOO_LONG)])
        self.resource.code = code

    def validate_params(self, type: ResourceType, params: dict[str, str]):
        definitions = self.department.params()
        rules = {name: self.find_broken_rule(definitions.get(name), params.get(name)) for name in type.required}
        problems = [ResourceProblem(param=name, rule=rule) for name, rule in rules.items() if rule is not None]
        problems += [ResourceProblem(param=name, rule=ResourceRule.NOT_ALLOWED)
                     for name in params if name != 'type' and name not in type.required]
        if problems: raise InvalidResourceParam(problems)

    # Only the first broken rule. Keep the rules the same as in web/services/resource-validator.ts;
    # both are tested with tests/fixtures/resource_validation.json.
    def find_broken_rule(self, definition: ResourceParam | None, value: str | None) -> ResourceRule | None:
        if definition is None: return ResourceRule.UNDEFINED_PARAM
        if not value: return ResourceRule.REQUIRED
        value = value.upper()
        if value in definition.disabledvalues: return ResourceRule.DISABLED
        if definition.strict and value not in definition.values: return ResourceRule.NOT_IN_VALUES
        if definition.maxvaluelength is not None and len(value) > definition.maxvaluelength: return ResourceRule.TOO_LONG
        return None
