from sqlalchemy import Select

from app.libs.fuzzy_search import THRESHOLD, fuzzy_score
from app.models.resource import ResourceOperation
from .base_cruds import BaseCruds
from .. import models, schemes

class EntryCruds(BaseCruds[models.Entry]):
    __model__ = models.Entry
    
    __create_scheme__ = schemes.Entry
    __change_scheme__ = schemes.Entry

    def filter_query(self, query: Select, department_id: int | None = None, resource_id: int | None = None,
                     user_id: int | None = None, operation: ResourceOperation | None = None, search: str | None = None, **params):
        query = super().filter_query(query, **params)
        entry = self.__model__
        if department_id is not None: query = query.where(entry.department_id == department_id)
        if resource_id is not None: query = query.where(entry.resource_id == resource_id)
        if user_id is not None: query = query.where(entry.user_id == user_id)
        if operation is not None: query = query.where(entry.operation == operation.value)
        score = fuzzy_score(search, entry.resource_code, entry.username)
        if score is not None: query = query.where(score > THRESHOLD)
        return query

    # the newest first, also when searching: in a history the date matters more than the match
    def order_query(self, query: Select, **params):
        return query.order_by(self.__model__.created_at.desc(), self.__model__.id.desc())
