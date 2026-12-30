import re

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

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
    return JSONResponse(status_code=error.status_code, content={"detail": str(error)})


def resource_error_handler(request: Request, error: AppError) -> JSONResponse:
    # resource validation collects several problems: always answer with a list
    problems = error.args[0] if error.args else []
    if not isinstance(problems, list):
        problems = [str(problems)]
    return JSONResponse(status_code=error.status_code, content={"detail": problems})


def integrity_error_handler(request: Request, error: IntegrityError) -> JSONResponse:
    if getattr(error.orig, "pgcode", None) != UNIQUE_VIOLATION:
        raise error
    # e.g. "Key (code)=(CA) already exists."; the wording depends on the language of the server
    match = re.search(r"\((.+?)\)=\((.*)\)", error.orig.diag.message_detail or "")
    detail = f"{match[1]} {match[2]} already exists" if match else "record already exists"
    return JSONResponse(status_code=status.HTTP_409_CONFLICT, content={"detail": detail})


def register_error_handlers(app: FastAPI) -> None:
    # the handler of the most specific class wins, so InvalidResourceParam
    # (a subclass of AppError) gets resource_error_handler instead of app_error_handler
    from app.services.resource_setup import InvalidResourceParam

    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(InvalidResourceParam, resource_error_handler)
    app.add_exception_handler(IntegrityError, integrity_error_handler)
