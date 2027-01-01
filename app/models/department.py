# from asyncio.windows_events import NULL
# from dataclasses import fields
from typing import Dict
from pydantic import ValidationError
from sqlalchemy import String, JSON
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, validates
from sqlalchemy.sql import func



from app import descriptors, schemes
from app.errors import UnreadableDefinitions
from .app_model import AppModel

class Department(AppModel):
   
    # compute_fields = ["definitions"]
    __tablename__ = "departments"
    __compute_fields__ = ['definitions']
    
    name: Mapped[str] = mapped_column(String(50), index=True, unique=True)
    code: Mapped[str] = mapped_column(String(50), index=True, unique=True)

    jsondata: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSON), default=dict)

    @validates('code', 'name')
    def convert_upper(self, key, value):
        return value.upper()
        
    definitions: Dict = descriptors.DictDeepField(dictfield="jsondata")

    def read_definitions(self) -> schemes.DepartmentDefinitions:
        """Complete, with the optional fields. Definitions saved before their shape was checked can be unreadable."""
        try: return schemes.DepartmentDefinitions.model_validate(self.definitions or {})
        except ValidationError as error: raise UnreadableDefinitions("the definitions of this department can not be read") from error

    def types(self) -> dict[str, schemes.ResourceType]:
        return {type.name: type for type in self.read_definitions().types}

    def params(self) -> dict[str, schemes.ResourceParam]:
        return self.read_definitions().parameters
