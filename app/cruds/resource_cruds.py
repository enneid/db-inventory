
from sqlalchemy.orm import Session
from sqlalchemy import Select
from app import schemes
from app import models
from app.models.resource import ResourceOperation
from app.models.entry import Entry
from app.models.department import Department
from app.services.resource_setup import InvalidResourceParam, ResourceSetup

from .base_cruds import BaseCruds


class ResourceCruds(BaseCruds[models.Resource]):
    __model__ = models.Resource
    
    __create_scheme__ = schemes.ResourceCreate
    __change_scheme__ = schemes.Resource
    __department: Department | None = None

    def current_username(self):
        return getattr(self.current_user, "username", "anonymous")

    def current_user_id(self):
        return getattr(self.current_user, "id", None)   

    @property
    def department(self) -> Department | None:
        return self.__department or self.record.department

    @department.setter
    def department(self, department: Department):
        self.__department = department

    def prepare_create(self, params: schemes.ResourceCreate):
        model = self.__model__() 
        department = self.db.get(Department, params.department_id)
        if department is None: raise InvalidResourceParam(f"department {params.department_id} not found")
        self.department = department
        model.department = department
        setup = ResourceSetup(department, model)
        type =setup.determine_type(params.params)
        setup.validate_params(type, params.params)
        setup.prepare_resource(type, params.params)
        model.amount = params.amount
        return model

    def create(self, params: schemes.ResourceCreate, commit: bool | None = True) -> models.Resource:
        model = self.prepare_create(params)
        self.db.add(model)
        self.push_changes(False)
        self.db.refresh(model)
        self._create_entry(ResourceOperation.SET, params.amount, "initial", model)
        self.push_changes(commit)
        return model

    def filter_query(self, query: Select, department_id: int|None = None, **params):
        query = super().filter_query(query,  **params)     
        if department_id is not None: return query.where(self.__model__.department_id == department_id)
        else:  return query
    

    
    def make_operation(self, operation: ResourceOperation, amount: int, message: str=''):
        message = (message or '').strip()
        username = self.current_username()
        relative = True
        match operation:
            case ResourceOperation.PUSH:
                pass
            case ResourceOperation.POP:
                pass
            case ResourceOperation.SET:
                relative =False
            case ResourceOperation.REMOVE:
                raise Exception("remove not supported")
            case  ResourceOperation.REPORT:
                if(message == ""): 
                    message =f"Resource {self.record.code} from {self.department.name} has been reported error by {username} with amount {amount}"
                amount = 0            
        if(message == ""): 
            message =f"Resource {self.record.code} from {self.department.name} has been {operation.value.lower()}ed by {username} with amount {amount}"

        self._change_amount(amount, relative)
        self._create_entry(operation, amount, message)
        self.push_changes()
        self.reload_record()
        return self.record


    def _change_amount(self, variable, relative = True):
        if(relative):
           if(variable == 0): return
           self.record.amount = self.__model__.amount + variable
        else:
           self.record.amount = variable

    def _create_entry(self, operation: ResourceOperation, amount, message, resource: models.Resource | None = None):
        dep =  self.department
        resource = resource or self.record
        entry = Entry(operation=operation.value, 
            resource_id= resource.id, 
            resource_code= resource.code, 
            department_id= dep.id, 
            department_code= dep.code,
            user_id= self.current_user_id(),
            username= self.current_username(),
            amount= amount,
            message= message
        )
        self.db.add(entry)