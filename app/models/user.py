from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.models.department import Department
from .app_model import AppModel


class User(AppModel):
    __tablename__ = "users"
    __compute_fields__ = ['message']

    username: Mapped[str] = mapped_column(String(50), index=True, unique=True)
    encrypted_password: Mapped[str] = mapped_column(String(100))
    jsondata: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSON), default=dict)

    active: Mapped[bool] = mapped_column(index=True, default=True)
    role: Mapped[str] = mapped_column(String(50), index=True)
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id", ondelete="SET NULL"), index=True)
    department: Mapped[Department | None] = relationship()

    @property
    def department_code(self) -> str | None:
        return self.department.code if self.department is not None else None

    @validates('username', 'role')
    def convert_upper(self, key, value):
        return value.upper()
