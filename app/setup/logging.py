import logging
import re
from logging.handlers import RotatingFileHandler

from .settings import logger

_format: str = "%(asctime)s - %(levelname)s - %(message)s"
_datefmt: str = "%Y-%m-%d %H:%M:%S"

BCRYPT_HASH: re.Pattern[str] = re.compile(r"\$2[abxy]?\$\d\d\$[./A-Za-z0-9]+")


class CustomFormatter(logging.Formatter):

    grey = "\x1b[38;20m"
    yellow = "\x1b[33;20m"
    red = "\x1b[31;20m"
    bold_red = "\x1b[31;1m"
    reset = "\x1b[0m"
    format = _format

    FORMATS = {
        logging.DEBUG: grey + format + reset,
        logging.INFO: grey + format + reset,
        logging.WARNING: yellow + format + reset,
        logging.ERROR: red + format + reset,
        logging.CRITICAL: bold_red + format + reset
    }

    def format(self, record):
        log_fmt = self.FORMATS.get(record.levelno)
        formatter = logging.Formatter(log_fmt)
        return formatter.format(record)


class HashMaskingFormatter(logging.Formatter):
    """Replaces password hashes in the finished text of another formatter, tracebacks included."""

    formatter: logging.Formatter

    def __init__(self, formatter: logging.Formatter) -> None:
        super().__init__()
        self.formatter = formatter

    def format(self, record: logging.LogRecord) -> str:
        return BCRYPT_HASH.sub("***", self.formatter.format(record))


def sql_as_debug(record: logging.LogRecord) -> bool:
    # SQLAlchemy logs queries at INFO, and from DEBUG on also the rows of the results
    if record.levelno == logging.INFO:
        record.levelno, record.levelname = logging.DEBUG, "DEBUG"
    return True


def create_handlers(settings: dict) -> list[logging.Handler]:
    console = logging.StreamHandler()
    console.setLevel(settings["level"].upper())
    console.setFormatter(HashMaskingFormatter(CustomFormatter()))
    if not settings["filename"]: return [console]

    file = RotatingFileHandler(settings["filename"], maxBytes=int(settings["file_max_megabytes"] * 1024 * 1024),
                               backupCount=settings["file_backups"], encoding="utf-8", delay=True)
    file.setLevel(settings["filelevel"].upper())
    file.setFormatter(HashMaskingFormatter(logging.Formatter(_format, _datefmt)))
    return [file, console]


def configure_logging(settings: dict) -> None:
    handlers = create_handlers(settings)
    level = min(handler.level for handler in handlers)
    root = logging.getLogger()
    root.setLevel(level)
    for handler in handlers: root.addHandler(handler)

    # never DEBUG: the rows of the results would be logged
    sql_logger = logging.getLogger("sqlalchemy.engine.Engine")
    sql_logger.setLevel(logging.INFO if level <= logging.DEBUG else logging.WARNING)
    sql_logger.addFilter(sql_as_debug)
    logging.getLogger("sqlalchemy.pool").setLevel(logging.INFO)

    # uvicorn prints the tracebacks of errors 500 with its own handlers, set before the application is imported
    for handler in logging.getLogger("uvicorn").handlers:
        handler.setFormatter(HashMaskingFormatter(handler.formatter or logging.Formatter()))


configure_logging(logger)
