from app.models.department import Department
from app.models.resource import Resource
from app.schemes import ResourceParam, ResourceType
from app.errors import AppError
from fastapi import status

class InvalidResourceParam(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

class ResourceSetup:
    department: Department
    resource: Resource


    def __init__(self, department: Department, resource: Resource):
        self.department = department
        self.resource = resource

    def determine_type(self, params: dict[str, str]) -> ResourceType:
        if(params.get('type') is None): raise InvalidResourceParam("type is required")
        type = self.department.types().get(params['type'])
        if(type is None): raise InvalidResourceParam(f"invalid type {params['type']}")
        return type

    def prepare_resource(self, type: ResourceType,  params: dict[str, str]):
        parts = []
        codes = []
        for k in type.required:
            parts.append(f"{k.upper()}#{params[k]}".upper())
            codes.append(params[k].upper())
        self.resource.params = " ".join([f"TYPE#{type.name.upper()}"]+parts)
        self.resource.code =  "/".join([self.department.code, type.code]+codes)

        

    def validate_params(self, type: ResourceType, params: dict[str, str]):   
        dparams =self.department.params()
        errors = []

        for k in type.required:
            v = dparams.get(k)
            if v is None:
                errors.append(f"{k} is not defined in department {self.department.code}")
                continue
            value = params.get(k)
            if value is None:
                errors.append(f"{k} is required")
                continue
            value = value.upper()
            if len(value) == 0:
                errors.append(f"{k} is empty")
            elif value in v.disabledvalues:
                errors.append(f"{k}: {value} is disabled")
            elif v.strict and value not in v.values:
                errors.append(f"{k}: {value} not {sorted(v.values)}")
            elif v.maxvaluelength is not None and len(value) > v.maxvaluelength:  
                errors.append(f"{k}: {value} is too long")
        remain = params.keys() - (set(type.required) | {'type'})
        if len(remain) > 0:
            errors.append(f"{', '.join(sorted(remain))} not allowed")
        if(len(errors) >0):
            raise InvalidResourceParam(errors)

              