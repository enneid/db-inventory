from app import schemes, models
from .base_cruds import BaseCruds

class DepartmentsCruds(BaseCruds[models.Department]):
    __model__ = models.Department
    
    __create_scheme__ = schemes.DepartmentChange
    __change_scheme__ = schemes.DepartmentChange

    def definitions(self) -> schemes.DepartmentDefinitions:
        return schemes.DepartmentDefinitions(types=list(self.record.types().values()), parameters=self.record.params())
