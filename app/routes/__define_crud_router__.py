import logging
import typing
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, create_model
from app.authentication import get_current_user
from app.cruds.base_cruds import BaseCruds
from app.models.user import User
from app.schemes.scheme_base import SchemeBase
from app.roles import Role, AdminRole
from app.errors import PermissionDenied

from sqlalchemy.orm import Session

from app.setup.database import db_session


def create_cruds_dependency(__cruds__: type[BaseCruds]):
    def func(id: int = None, db: Session = Depends(db_session), current_user: User = Depends(get_current_user) ): 
        return __cruds__(db, record_id=id, current_user=current_user)
    return func 

def no_department() -> int | None:
    return None


def no_owner() -> int | None:
    return None


def require_guard(role: type[Role], source=no_department, owner=no_owner):
    """The user needs the role in the department from `source`, or is the user whose id `owner` returns."""
    def guard(user: User = Depends(get_current_user),
              department_id: int | None = Depends(source),
              owner_id: int | None = Depends(owner)):
        if owner_id is not None and owner_id == user.id: return
        if not role().check_role(user, department_id):
            raise PermissionDenied("permission denied")
    return Depends(guard)

def __guard_for(action: str, roles: dict[str, tuple(type[Role], callable)]):
    # (role, source) or (role, source, owner)
    guard = roles.get(action) or roles.get("default") or (AdminRole, no_department)
    return require_guard(*guard)
     



     

def __partial_scheme__(scheme: type[SchemeBase]) -> type[SchemeBase]:
    """Scheme for update: every field may be omitted, and the id comes only from the path."""
    def annotation(field):
        # metadata has the limits, such as max_length
        return typing.Annotated[field.annotation, *field.metadata] if field.metadata else field.annotation

    fields = {name: (annotation(field), None) for name, field in scheme.model_fields.items() if name != "id"}
    return create_model(f"{scheme.__name__}Update", __base__=SchemeBase, **fields)


def __define_crud_router__(name: str, 
                           __cruds__: type[BaseCruds],
                           __index_params__: BaseModel,
                           __record_scheme__: SchemeBase,
                           __create_scheme__: SchemeBase,
                           cruds_dependecy = None,
                           roles: dict[str, tuple(type[Role], Callable[..., int | None])] = {"default":(AdminRole, no_department)},
                           exclude: typing.List[str]=[]
                           ):
    cruds_dependecy = cruds_dependecy or create_cruds_dependency(__cruds__)    
    router = APIRouter(
        prefix="/"+name,
        tags=[name],
        # dependencies=[Depends(get_token_header)],
        responses={404: {"description": "Not found"}})

  

    if("index" not in exclude):
        @router.get("/", response_model=typing.List[__record_scheme__], dependencies=[__guard_for("index", roles)] )
        def get_items(cruds: __cruds__=Depends(cruds_dependecy), limit: int = Query(100, ge=-1), offset: int = Query(0, ge=0), params = Depends(__index_params__)):
            return cruds.get_records(limit=limit, offset=offset, **params.model_dump() )

    if("count" not in exclude):
        @router.get("/count", dependencies=[__guard_for("index", roles)])
        def count_items(cruds: __cruds__=Depends(cruds_dependecy), params = Depends(__index_params__)):
                return cruds.count_records(**params.model_dump())

    if("create" not in exclude):
        @router.post("/", dependencies=[__guard_for("create", roles)], response_model=__record_scheme__)
        def create_item(params: __create_scheme__, cruds: __cruds__=Depends(cruds_dependecy)):
                return cruds.create(params )  


    if("get" not in exclude):
        @router.get("/{id}", response_model=__record_scheme__, dependencies=[__guard_for("get", roles)])
        def read_item(cruds: __cruds__=Depends(cruds_dependecy)):
            cruds.log_action("show", level=logging.DEBUG)
            return cruds.record
 


    if("delete" not in exclude):
        @router.delete("/{id}", dependencies=[__guard_for("delete", roles)])
        def delete_item(cruds: __cruds__=Depends(cruds_dependecy) ):
            cruds.destroy()
            return {"status": "success"}

    if("update" not in exclude):
        __update_scheme__ = __partial_scheme__(__cruds__.__change_scheme__)

        @router.put("/{id}", response_model=__record_scheme__, dependencies=[__guard_for("update", roles)])
        def update_item(params: __update_scheme__, cruds: __cruds__=Depends(cruds_dependecy)):
            return cruds.update(params)

    return router