import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from app.setup.settings import is_enabled

ROOT: Path = Path(__file__).resolve().parent.parent

# printed by a new process, because the settings are read once, when the module is imported
SHOW_SETTINGS: str = """
import json
from app import authentication
from app.setup import settings
print(json.dumps({
    "debug": settings.debug,
    "database": settings.database["NAME"],
    "hide_parameters": settings.logger["hide_parameters"],
    "cookie_httponly": authentication.COOKIE_HTTPONLY,
    "cookie_secure": authentication.COOKIE_SECURE,
    "access_minutes": authentication.ACCESS_TOKEN_LIFETIME.total_seconds() / 60,
    "refresh_days": authentication.REFRESH_TOKEN_LIFETIME.days,
}))
"""


def run_with(variables: dict[str, str]) -> subprocess.CompletedProcess[str]:
    """Reads the settings with these variables only: the ones of the developer (.env) are left out."""
    clean: dict[str, str] = {name: value for name, value in os.environ.items() if not name.startswith("DB_INVENTORY_")}
    return subprocess.run([sys.executable, "-c", SHOW_SETTINGS], cwd=ROOT, env={**clean, **variables},
                          capture_output=True, text=True)


def read_settings(**variables: str) -> dict[str, object]:
    result = run_with({f"DB_INVENTORY_{name}": value for name, value in variables.items()})
    assert result.returncode == 0, result.stderr
    return json.loads(result.stdout.splitlines()[-1])


def test_defaults() -> None:
    assert read_settings() == {
        "debug": True,
        "database": "dbinventory",
        "hide_parameters": True,
        "cookie_httponly": True,
        "cookie_secure": False,
        "access_minutes": 15,
        "refresh_days": 7,
    }


def test_variables_replace_the_defaults() -> None:
    assert read_settings(
        DEBUG="false",
        DATABASE_NAME="other",
        LOG_HIDE_PARAMETERS="false",
        COOKIE_HTTPONLY="false",
        COOKIE_SECURE="true",
        TOKEN_EXPIRE_MINUTES="5",
        REFRESH_TOKEN_EXPIRE_DAYS="1",
    ) == {
        "debug": False,
        "database": "other",
        "hide_parameters": False,
        "cookie_httponly": False,
        "cookie_secure": True,
        "access_minutes": 5,
        "refresh_days": 1,
    }


@pytest.mark.parametrize("variable, setting", [
    ("DEBUG", "debug"),
    ("LOG_HIDE_PARAMETERS", "logger.hide_parameters"),
    ("COOKIE_HTTPONLY", "auth.cookie_httponly"),
    ("COOKIE_SECURE", "auth.cookie_secure"),
])
def test_a_wrong_switch_stops_the_start(variable: str, setting: str) -> None:
    result = run_with({f"DB_INVENTORY_{variable}": "0"})

    assert result.returncode != 0
    assert f"{setting} must be true or false, not '0'" in result.stderr


@pytest.mark.parametrize("value, expected", [("true", True), ("False", False), (True, True), (False, False)])
def test_is_enabled(value: str | bool, expected: bool) -> None:
    assert is_enabled("name", value) is expected


@pytest.mark.parametrize("value", ["no", "0", "", None])
def test_is_enabled_rejects_other_values(value: str | None) -> None:
    with pytest.raises(ValueError, match="logger.hide_parameters must be true or false"):
        is_enabled("logger.hide_parameters", value)
