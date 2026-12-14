from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates
from app.models.department import Department
from app.models.resource import Resource
from app.models.user import User
from app import descriptors
from .app_model import AppModel

class Entry(AppModel):
    __tablename__ = "entries"
    __compute_fields__ = ['message', 'params']

    resource_id: Mapped[int | None] = mapped_column(ForeignKey("resources.id", ondelete="SET NULL"), index=True)
    resource: Mapped[Resource | None] = relationship('Resource')
    resource_code: Mapped[str | None] = mapped_column(String(50), index=True)
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id", ondelete="SET NULL"), index=True)
    department: Mapped[Department | None] = relationship("Department")
    department_code: Mapped[str | None] = mapped_column(String(50), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    user: Mapped[User | None] = relationship("User")
    username: Mapped[str | None] = mapped_column(String(50), index=True)
    operation: Mapped[str] = mapped_column(String(50), index=True)
    amount: Mapped[int] = mapped_column(index=True, default=0)
    jsondata: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSON), default=dict)

    message: str = descriptors.DictDeepField(dictfield="jsondata")
    params: str = descriptors.DictDeepField(dictfield="jsondata")

    @validates('resource_code', 'department_code', 'username', 'operation')
    def convert_upper(self, key, value):
        return value.upper()
     