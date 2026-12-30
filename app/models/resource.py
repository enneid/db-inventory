from email.policy import default
from enum import Enum, unique
from operator import index
from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates
from app.models.department import Department
from .app_model import AppModel
from app import descriptors

class ResourceOperation(Enum):
    PUSH = "PUSH"
    POP = "POP"
    SET = "SET"
    REMOVE = "REMOVE"
    REPORT = "REPORT"
    LOCK = "LOCK"
    UNLOCK = "UNLOCK"


class Resource(AppModel):
    __tablename__ = "resources"


    code: Mapped[str] = mapped_column(String(50), index=True, unique=True)
    params: Mapped[str] = mapped_column(String(300), index=True)
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id", ondelete="SET NULL"), index=True)
    department: Mapped[Department | None] = relationship("Department")
    amount: Mapped[int] = mapped_column(index=True, default=0)
    jsondata: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSON), default=dict)

    @property
    def department_code(self) -> str | None:
        return self.department.code if self.department is not None else None

    @validates('code', 'params')
    def convert_upper(self, key, value):
        return value.upper()