from abc import abstractmethod
import logging
import typing

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session
from app.errors import RecordNotFound
from app.libs.action_log import log_action, record_label

from app.models.app_model import AppModel
from app.models.user import User
from app.schemes.scheme_base import SchemeBase

class BaseCruds[M: AppModel]:
    
    db: Session
    __model__: type[M]
    __create_scheme__: type[SchemeBase] = SchemeBase
    __change_scheme__: type[SchemeBase] = SchemeBase
    
    current_user: User | None
    commit_changes = True
    
    _record: M | None = None
    _record_id: int | None = None

    def __init__(self, db: Session, current_user: User | None = None, record_id: int | None = None, record: M | None = None):
        self.db = db
        self._record_id = record_id
        self._record = record
        self.current_user = current_user

    @property
    def record_id(self) -> int:
        if(self._record_id is None): raise Exception("record_id not set")
        return self._record_id

    @record_id.setter
    def record_id(self, id: int | None):
        self._record_id = id
        if (self._record is not None) and self._record.id != id: self._record = None

    @property
    def record(self) -> M:
        if self._record is None: self._record = self.find_record()
        return self._record

    @record.setter
    def record(self, rec: M | None):
        self._record = rec
        if rec is not None: self._record_id = rec.id             
        
    def get_records(self, limit: int = 100, offset: int = 0, **params) -> typing.Sequence[M]:
        """One page of the records; limit=-1 gives all of them."""
        log_action(self.current_user, "index", self.__model__.__name__, level=logging.DEBUG)
        return self.db.scalars(self.limit_query(self.prepare_query(**params), limit, offset)).all()

    def find_record(self, record_id: int | None = None) -> M:
        record_id = record_id or self.record_id
        record = self.db.get(self.__model__, record_id)
        if(record is None): raise RecordNotFound(f"{self.__model__.__name__} {record_id} not found")
        return record

    def reload_record(self) -> M:
        if(self._record): self.db.refresh(self._record)
        return self.record

    def filter_query(self, query: Select, **params):
        return query

    def order_query(self, query: Select, **params):   
        # with the id the order is always the same, so a record is never on two pages
        return query.order_by(self.__model__.updated_at, self.__model__.id)

    def limit_query(self, query: Select, limit: int = 100, offset: int = 0):
        query = query.offset(offset)
        if(limit != -1): query = query.limit(limit)
        return query

    def preload_query(self, query: Select, preolaod = [], **params  ):
        return query

    def count_records(self, **params):
        """Number of the records on all pages."""
        query = self.prepare_query(**params)
        return self.db.scalar(select(func.count()).select_from(query.order_by(None).subquery()))

    def prepare_query(self, query: Select | None = None,  preload = [], **params):
        if(query is None): query = self.query()
        query = self.filter_query(query, **params)
        query = self.order_query(query, **params)
        if(len(preload) >0 ): query = self.preload(query, preload)
        return query

    def query(self) -> Select[tuple[M]]:
        return select(self.__model__)

    def push_changes(self, commit: bool | None = None):
        if commit is None: commit = self.commit_changes
        if commit == True:
            self.db.commit()
        else:
            self.db.flush()      

    def prepare_create(self, params: SchemeBase) -> M:
        model = self.__model__() 
        return self.generic_prepare_update(params, resource=model)
    
    def create(self, params: SchemeBase, commit: bool | None = True) -> M:
        model = self.prepare_create(params)
        self.db.add(model)
        self.push_changes(commit)
        self.db.refresh(model)
        self.log_action("create", model)
        return model  

    def destroy(self, commit: bool | None = None):
       # the deleted record can not be read any more
       target = record_label(self.record)
       self.db.delete(self.record)
       self.push_changes(commit)
       log_action(self.current_user, "delete", target)


    def generic_prepare_update(self, params: SchemeBase, resource: M | None = None) -> M:
        resource = resource or self.record
        for var, value in vars(params).items():
            if value: setattr(resource, var, value)
        return resource     

    def prepare_update(self, params: SchemeBase, resource: M | None = None) -> M:
        # only the fields that were sent, also when they are empty
        resource = resource or self.record
        for var, value in params.model_dump(exclude_unset=True, exclude={"id"}).items():
            setattr(resource, var, value)
        return resource

    def update(self, params: SchemeBase, commit: bool | None = None) -> M:
        changed = self.change_record(params)
        self.push_changes(commit)
        self.db.refresh(self.record)
        self.log_update(changed)
        return self.record

    def change_record(self, params: SchemeBase) -> list[str]:
        """Names of the fields that got another value."""
        fields = params.model_dump(exclude_unset=True, exclude={"id"})
        before = {name: getattr(self.record, name, None) for name in fields}
        self.prepare_update(params)
        return [name for name in fields if getattr(self.record, name, None) != before[name]]

    def log_action(self, action: str, record: M | None = None, detail: str = "", level: int = logging.INFO) -> None:
        log_action(self.current_user, action, record_label(record or self.record), detail, level)

    def log_update(self, changed: list[str]) -> None:
        # only the names: the values may be private
        self.log_action("update", detail=", ".join(changed) or "no changes")
    