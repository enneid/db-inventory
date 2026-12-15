from sqlalchemy.orm import Session

from app.errors import AppError, PermissionDenied
from app.libs.crypto import create_hash, verify_hash
from .base_cruds import BaseCruds

from .. import models, schemes


class PasswordChangeError(AppError):
    pass


class UserCruds(BaseCruds[models.User]):
    __model__ = models.User

    __create_scheme__ = schemes.UserCreate
    __change_scheme__ = schemes.UserBase

    def prepare_create(self, params: schemes.UserCreate) -> models.User:
        user_params = schemes.UserBase.model_validate(params.model_dump(exclude={"password"}))
        user = self.generic_prepare_update(user_params, resource=self.__model__())
        user.encrypted_password = create_hash(params.password)
        return user

    def change_password(self, params: schemes.UserPasswordChange, commit: bool | None = None) -> models.User:
        if self.current_user is None or self.current_user.id != self.record_id:
            raise PermissionDenied("you can change only your own password")
        if params.old_password is None or not verify_hash(params.old_password, self.record.encrypted_password):
            raise PasswordChangeError("old password is incorrect")
        self.record.encrypted_password = create_hash(params.new_password)
        self.push_changes(commit)
        return self.record
