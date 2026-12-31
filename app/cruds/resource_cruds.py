
from fastapi import status
from sqlalchemy.orm import Session
from sqlalchemy import Select
from app import schemes
from app import models
from app.models.resource import ResourceOperation
from app.models.entry import Entry
from app.libs.fuzzy_search import THRESHOLD, fuzzy_score
from app.models.department import Department
from app.schemes import ResourceStatus
from app.schemes.fields import MAX_INTEGER
from app.services.resource_setup import InvalidResourceParam, ResourceSetup

from app.errors import AppError
from .base_cruds import BaseCruds


class NotEnoughResource(AppError):
    status_code = status.HTTP_409_CONFLICT


class TooMuchResource(AppError):
    status_code = status.HTTP_409_CONFLICT


class ResourceNotActive(AppError):
    status_code = status.HTTP_423_LOCKED


class ResourceNotObsolete(AppError):
    status_code = status.HTTP_409_CONFLICT


# operations written to the history when the status changes
STATUS_OPERATIONS = {
    ResourceStatus.ACTIVE: ResourceOperation.UNLOCK,
    ResourceStatus.LOCKED: ResourceOperation.LOCK,
    ResourceStatus.OBSOLETE: ResourceOperation.OBSOLETE,
}


class ResourceCruds(BaseCruds[models.Resource]):
    __model__ = models.Resource
    
    __create_scheme__ = schemes.ResourceCreate
    __change_scheme__ = schemes.ResourceChange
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
        if department is None:
            raise InvalidResourceParam([schemes.ResourceProblem(param="department_id", rule=schemes.ResourceRule.NOT_FOUND)])
        self.department = department
        model.department = department
        setup = ResourceSetup(department, model)
        type =setup.determine_type(params.params)
        setup.validate_params(type, params.params)
        setup.prepare_resource(type, params.params)
        model.amount = params.amount
        model.description = params.description
        return model

    def create(self, params: schemes.ResourceCreate, commit: bool | None = True) -> models.Resource:
        model = self.prepare_create(params)
        self.db.add(model)
        self.push_changes(False)
        self.db.refresh(model)
        self._create_entry(ResourceOperation.SET, params.amount, "", model)
        self.push_changes(commit)
        self.log_action("create", model)
        return model

    def update(self, params: schemes.ResourceChange, commit: bool | None = None) -> models.Resource:
        self._lock_record()
        old_status = self.record.status
        changed = self.change_record(params)
        if self.record.status != old_status:
            self._create_entry(STATUS_OPERATIONS[ResourceStatus(self.record.status)], 0, "")
        self.push_changes(commit)
        self.reload_record()
        self.log_update(changed)
        return self.record

    # The entries of the resource stay, only without its id.
    def destroy(self, commit: bool | None = None):
        self._lock_record()
        if self.record.status != ResourceStatus.OBSOLETE.value:
            raise ResourceNotObsolete(f"{self.record.code} is {self.record.status.lower()}, only obsolete resources can be deleted")
        self._create_entry(ResourceOperation.REMOVE, self.record.amount, "")
        self.push_changes(False)
        super().destroy(commit)

    def filter_query(self, query: Select, department_id: int | None = None, search: str | None = None, **params):
        query = super().filter_query(query, **params)
        if department_id is not None: query = query.where(self.__model__.department_id == department_id)
        score = self.search_score(search)
        if score is not None: query = query.where(score > THRESHOLD)
        return query

    # the best matches first; the code is unique and does not change after an operation, unlike updated_at
    def order_query(self, query: Select, search: str | None = None, **params):
        score = self.search_score(search)
        if score is not None: query = query.order_by(score.desc())
        return query.order_by(self.__model__.code)

    def search_score(self, search: str | None):
        return fuzzy_score(search, self.__model__.code, self.__model__.params)

    
    def make_operation(self, operation: ResourceOperation, amount: int, message: str=''):
        # empty when nobody wrote a comment
        message = (message or '').strip()
        match operation:
            case ResourceOperation.REMOVE:
                raise Exception("remove not supported")
            case ResourceOperation.REPORT:
                amount = 0

        self._change_amount(operation, amount)
        self._create_entry(operation, amount, message)
        self.push_changes()
        self.reload_record()
        self.log_action(operation.value.lower(), detail=str(amount))
        return self.record


    # The row is locked until the commit, so simultaneous operations can not take the same items
    # or change a resource that somebody has just made not active.
    def _lock_record(self):
        self.db.refresh(self.record, with_for_update=True)

    def _change_amount(self, operation: ResourceOperation, amount: int):
        self._lock_record()
        if operation != ResourceOperation.REPORT and self.record.status != ResourceStatus.ACTIVE.value:
            raise ResourceNotActive(f"{self.record.code} is {self.record.status.lower()}")
        match operation:
            case ResourceOperation.PUSH:
                if amount > MAX_INTEGER - self.record.amount:
                    raise TooMuchResource(f"there can not be more than {MAX_INTEGER} of {self.record.code}")
                self.record.amount += amount
            case ResourceOperation.POP:
                if amount > self.record.amount:
                    raise NotEnoughResource(f"only {self.record.amount} of {self.record.code} left")
                self.record.amount -= amount
            case ResourceOperation.SET:
                self.record.amount = amount

    def _create_entry(self, operation: ResourceOperation, amount, message, resource: models.Resource | None = None):
        dep =  self.department
        resource = resource or self.record
        entry = Entry(operation=operation.value, 
            resource_id= resource.id, 
            resource_code= resource.code, 
            department_id= dep.id if dep else None,
            # the department may be deleted already; the code of a resource starts with its code
            department_code= dep.code if dep else resource.code.split("/")[0],
            user_id= self.current_user_id(),
            username= self.current_username(),
            amount= amount,
            message= message
        )
        self.db.add(entry)