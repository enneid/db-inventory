import logging
import re
import typing

if typing.TYPE_CHECKING:
    from app.models.app_model import AppModel
    from app.models.user import User

logger: logging.Logger = logging.getLogger("app.actions")

# and halves of surrogate pairs, which can not be written to the file
LINE_BREAKS: re.Pattern[str] = re.compile(r"[\x00-\x1f\x7f\x85\u2028\u2029\ud800-\udfff]")


def one_line(text: object) -> str:
    """Text from a user can not start a new line, which would look like another entry of the log."""
    return LINE_BREAKS.sub(lambda match: repr(match[0])[1:-1], str(text))


def user_label(user: "User | None") -> str:
    return f"{user.username}({user.id})" if user is not None else "anonymous"


def record_label(record: "AppModel") -> str:
    """Type, id and the name people know: "Resource 20 CA/SW/CEDAR/2X4"."""
    names = (getattr(record, field, None) for field in ("code", "resource_code", "username"))
    name = next((name for name in names if name), "")
    return f"{type(record).__name__} {record.id} {name}".rstrip()


def log_action(user: "User | None", action: str, target: str = "", detail: str = "", level: int = logging.INFO) -> None:
    """One line: who, what, on what. Never put values of the fields in the detail."""
    if not logger.isEnabledFor(level): return
    text = " ".join(part for part in (user_label(user), action, target) if part)
    if detail != "": text += f": {detail}"
    logger.log(level, "%s", one_line(text))


def log_failed_login(username: str) -> None:
    # as long as the longest username: anybody can send anything here
    logger.warning("login failed: %s", one_line(username[:50]))
