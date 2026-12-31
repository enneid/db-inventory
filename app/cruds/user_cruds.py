from sqlalchemy.orm import Session

from app.errors import AppError, PermissionDenied
from app.libs.crypto import create_hash, verify_hash
from app.roles import AdminRole
from .base_cruds import BaseCruds

from .. import models, schemes


class PasswordChangeError(AppError):
    pass


class UserCruds(BaseCruds[models.User]):
    __model__ = models.User

    __create_scheme__ = schemes.UserCreate
    __change_scheme__ = schemes.UserChange

    def prepare_create(self, params: schemes.UserCreate) -> models.User:
        user_params = schemes.UserBase.model_validate(params.model_dump(exclude={"password"}))
        user = self.generic_prepare_update(user_params, resource=self.__model__())
        user.encrypted_password = create_hash(params.password)
        return user

    # An admin can not take the access away from themselves. The one who makes the change stays an admin,
    # so the system always has one.
    def prepare_update(self, params: schemes.UserChange, resource: models.User | None = None) -> models.User:
        role = params.model_dump(exclude_unset=True).get("role")
        # roles are stored uppercased (User.convert_upper)
        if self.is_own_record() and role is not None and role.upper() != self.record.role:
            raise PermissionDenied("you can not change your own role")
        return super().prepare_update(params, resource)

    def destroy(self, commit: bool | None = None):
        if self.is_own_record():
            raise PermissionDenied("you can not delete your own account")
        super().destroy(commit)

    def is_own_record(self) -> bool:
        return self.current_user is not None and self.current_user.id == self.record_id

    # Users change their own password and have to know the old one, admins too: an open session is not enough.
    # Admins set the passwords of the others without it.
    def change_password(self, params: schemes.UserPasswordChange, commit: bool | None = None) -> models.User:
        if self.is_own_record():
            self.check_old_password(params)
        elif self.current_user is None or not AdminRole().check_role(self.current_user):
            raise PermissionDenied("you can change only your own password")
        self.record.encrypted_password = create_hash(params.new_password)
        self.push_changes(commit)
        self.log_action("change_password")
        return self.record

    def check_old_password(self, params: schemes.UserPasswordChange):
        if params.old_password is None or not verify_hash(params.old_password, self.record.encrypted_password):
            raise PasswordChangeError("old password is incorrect")
