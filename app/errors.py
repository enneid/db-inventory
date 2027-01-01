import re
import typing

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError, IntegrityError

from app.libs.action_log import one_line
from app.libs.request_log import set_reject_reason

if typing.TYPE_CHECKING:
    from app.services.definitions_validator import InvalidDefinitions
    from app.services.resource_setup import InvalidResourceParam

# PostgreSQL error codes
UNIQUE_VIOLATION: str = "23505"
FOREIGN_KEY_VIOLATION: str = "23503"


class AppError(Exception):
    """Base of the application's domain errors; status_code is the HTTP answer."""
    status_code: int = status.HTTP_400_BAD_REQUEST


class PermissionDenied(AppError):
    status_code = status.HTTP_403_FORBIDDEN


class RecordNotFound(AppError, LookupError):
    status_code = status.HTTP_404_NOT_FOUND


class UnreadableDefinitions(AppError):
    """Saved before their shape was checked. Not a 500: the client can offer to enter them again."""
    status_code = status.HTTP_409_CONFLICT


def app_error_handler(request: Request, error: AppError) -> JSONResponse:
    set_reject_reason(request, str(error))
    return JSONResponse(status_code=error.status_code, content={"detail": str(error)})


def resource_error_handler(request: Request, error: "InvalidResourceParam") -> JSONResponse:
    problems = ", ".join(f"{problem.param} {problem.rule.value}" for problem in error.problems)
    set_reject_reason(request, problems)
    # resource validation collects several problems: [{"param": "species", "rule": "required"}, ...]
    return JSONResponse(status_code=error.status_code, content={"detail": [problem.model_dump() for problem in error.problems]})


def definitions_error_handler(request: Request, error: "InvalidDefinitions") -> JSONResponse:
    # the paths have names from the request, so they can be long
    set_reject_reason(request, ", ".join(f"{problem.path} {problem.rule.value}" for problem in error.problems)[:200])
    # [{"path": "types.0.code", "rule": "duplicate"}, ...]
    return JSONResponse(status_code=error.status_code, content={"detail": [problem.model_dump() for problem in error.problems]})


def integrity_error_handler(request: Request, error: IntegrityError) -> JSONResponse:
    code: str | None = getattr(error.orig, "pgcode", None)
    if code not in (UNIQUE_VIOLATION, FOREIGN_KEY_VIOLATION):
        raise error
    # e.g. "Key (code)=(CA) already exists."; the wording depends on the language of the server
    match = re.search(r"\((.+?)\)=\((.*)\)", error.orig.diag.message_detail or "")
    record: str = f"{match[1]} {match[2]}" if match else "record"
    if code == UNIQUE_VIOLATION:
        status_code, detail = status.HTTP_409_CONFLICT, f"{record} already exists"
    else:
        # foreign keys are ON DELETE SET NULL, so it is always about a missing record, never about a deleted one
        status_code, detail = status.HTTP_422_UNPROCESSABLE_CONTENT, f"{record} does not exist"
    set_reject_reason(request, detail)
    return JSONResponse(status_code=status_code, content={"detail": detail})


def data_error_handler(request: Request, error: DataError) -> JSONResponse:
    """A safety net for values the schemes let through, e.g. an id or offset out of range. A field that gets here should have a rule of its own."""
    # the class says enough (StringDataRightTruncation); the message may hold the value
    set_reject_reason(request, f"rejected by the database: {type(error.orig).__name__}")
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, content={"detail": "a value is too long or out of range"})


def validation_error_handler(request: Request, error: RequestValidationError) -> JSONResponse:
    # only the names of the fields: the values may hold a password
    fields = ", ".join(".".join(map(str, problem["loc"])) for problem in error.errors())
    # names of the keys come from the request too, so they can be long
    set_reject_reason(request, f"invalid {fields}"[:200])
    # Without `input` and `ctx` of FastAPI: they repeat the values, which may be private or impossible to write as JSON (NaN).
    # The names of the keys may be impossible to write too.
    detail = [{"type": problem["type"], "loc": [one_line(part) if isinstance(part, str) else part for part in problem["loc"]], "msg": problem["msg"]}
              for problem in error.errors()]
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, content={"detail": detail})


def register_error_handlers(app: FastAPI) -> None:
    # the handler of the most specific class wins, so InvalidResourceParam and InvalidDefinitions
    # (subclasses of AppError) get their own handlers instead of app_error_handler
    from app.services.definitions_validator import InvalidDefinitions
    from app.services.resource_setup import InvalidResourceParam

    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(InvalidResourceParam, resource_error_handler)
    app.add_exception_handler(InvalidDefinitions, definitions_error_handler)
    app.add_exception_handler(IntegrityError, integrity_error_handler)
    app.add_exception_handler(DataError, data_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
