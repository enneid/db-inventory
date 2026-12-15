import typing
from fastapi import Depends
from pydantic import BaseModel
from app.schemes.user import User, UserCreate, UserPasswordChange
from app.cruds.user_cruds import UserCruds
from .__define_crud_router__ import __define_crud_router__, create_cruds_dependency

class IndexParams(BaseModel):
    role: typing.Optional[str] = None
    department: typing.Optional[str] = None
    department_id: typing.Optional[str] = None
    username: typing.Optional[str] = None


cruds_dependency = create_cruds_dependency(UserCruds)
user_router = __define_crud_router__("users", UserCruds, IndexParams, User, UserCreate, cruds_dependecy=cruds_dependency)

@user_router.put("/{id}/change_password")
def change_password(params: UserPasswordChange, cruds: UserCruds = Depends(cruds_dependency)):
    cruds.change_password(params)
    return {"status": "success"}
