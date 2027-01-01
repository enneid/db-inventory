from app import schemes, models
from app.services.definitions_validator import DefinitionsValidator, InvalidDefinitions
from .base_cruds import BaseCruds

class DepartmentsCruds(BaseCruds[models.Department]):
    __model__ = models.Department
    
    __create_scheme__ = schemes.DepartmentChange
    __change_scheme__ = schemes.DepartmentChange

    def definitions(self) -> schemes.DepartmentDefinitions:
        # All types, also old ones with the same name (Department.types() has only the last), or the edit form would lose them.
        return self.record.read_definitions()

    def prepare_create(self, params: schemes.DepartmentChange) -> models.Department:
        self._check_definitions(params.definitions)
        return super().prepare_create(params)

    # Definitions that were not sent are empty here, so old wrong ones do not stop other changes.
    def prepare_update(self, params: schemes.DepartmentChange, resource: models.Department | None = None) -> models.Department:
        self._check_definitions(params.definitions)
        return super().prepare_update(params, resource)

    def _check_definitions(self, definitions: dict | None) -> None:
        if definitions is None: return
        problems = DefinitionsValidator().validate(schemes.DepartmentDefinitions.model_validate(definitions))
        if problems: raise InvalidDefinitions(problems)
