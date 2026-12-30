import re
import typing

from fastapi import FastAPI, Request, status
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.libs.request_log import set_reject_reason

if typing.TYPE_CHECKING:
    from app.services.resource_setup import InvalidResourceParam

# PostgreSQL error code
UNIQUE_VIOLATION = "23505"


class AppError(Exception):
    """Base of the application's domain errors; status_code is the HTTP answer."""
    status_code: int = status.HTTP_400_BAD_REQUEST


class PermissionDenied(AppError):
    status_code = status.HTTP_403_FORBIDDEN


class RecordNotFound(AppError, LookupError):
    status_code = status.HTTP_404_NOT_FOUND


def app_error_handler(request: Request, error: AppError) -> JSONResponse:
    set_reject_reason(request, str(error))
    return JSONResponse(status_code=error.status_code, content={"detail": str(error)})


def resource_error_handler(request: Request, error: "InvalidResourceParam") -> JSONResponse:
    problems = ", ".join(f"{problem.param} {problem.rule.value}" for problem in error.problems)
    set_reject_reason(request, problems)
    # resource validation collects several problems: [{"param": "species", "rule": "required"}, ...]
    return JSONResponse(status_code=error.status_code, content={"detail": [problem.model_dump() for problem in error.problems]})


def integrity_error_handler(request: Request, error: IntegrityError) -> JSONResponse:
    if getattr(error.orig, "pgcode", None) != UNIQUE_VIOLATION:
        raise error
    # e.g. "Key (code)=(CA) already exists."; the wording depends on the language of the server
    match = re.search(r"\((.+?)\)=\((.*)\)", error.orig.diag.message_detail or "")
    detail = f"{match[1]} {match[2]} already exists" if match else "record already exists"
    set_reject_reason(request, detail)
    return JSONResponse(status_code=status.HTTP_409_CONFLICT, content={"detail": detail})


async def validation_error_handler(request: Request, error: RequestValidationError) -> JSONResponse:
    # only the names of the fields: the values may hold a password
    fields = ", ".join(".".join(map(str, problem["loc"])) for problem in error.errors())
    # names of the keys come from the request too, so they can be long
    set_reject_reason(request, f"invalid {fields}"[:200])
    return await request_validation_exception_handler(request, error)


def register_error_handlers(app: FastAPI) -> None:
    # the handler of the most specific class wins, so InvalidResourceParam
    # (a subclass of AppError) gets resource_error_handler instead of app_error_handler
    from app.services.resource_setup import InvalidResourceParam

    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(InvalidResourceParam, resource_error_handler)
    app.add_exception_handler(IntegrityError, integrity_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
