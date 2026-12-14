# from asyncio.windows_events import NULL
# from dataclasses import fields
from typing import Dict
from sqlalchemy import String, JSON
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, validates
from sqlalchemy.sql import func

from app import descriptors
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

    class Meta:
        pass
