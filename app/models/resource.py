from email.policy import default
from enum import Enum, unique
from operator import index
from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates
from app.models.department import Department
from app.schemes import ResourceStatus
from .app_model import AppModel
from app import descriptors

MAX_CODE_LENGTH: int = 50


class ResourceOperation(Enum):
    PUSH = "PUSH"
    POP = "POP"
    SET = "SET"
    REMOVE = "REMOVE"
    REPORT = "REPORT"
    LOCK = "LOCK"
    UNLOCK = "UNLOCK"
    OBSOLETE = "OBSOLETE"


class Resource(AppModel):
    __tablename__ = "resources"


    code: Mapped[str] = mapped_column(String(MAX_CODE_LENGTH), index=True, unique=True)
    params: Mapped[str] = mapped_column(String(300), index=True)
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id", ondelete="SET NULL"), index=True)
    department: Mapped[Department | None] = relationship("Department")
    amount: Mapped[int] = mapped_column(index=True, default=0)
    description: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(20), index=True, default=ResourceStatus.ACTIVE.value, server_default=ResourceStatus.ACTIVE.value)
    jsondata: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSON), default=dict)

    @property
    def department_code(self) -> str | None:
        return self.department.code if self.department is not None else None

    @validates('code', 'params')
    def convert_upper(self, key, value):
        return value.upper()

    @validates('status')
    def convert_status(self, key, value):
        return ResourceStatus(value).value