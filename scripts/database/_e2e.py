import re
import sys

from app.setup.settings import database


def e2e_database_name() -> str:
    """Name of the database of the e2e tests; ends the script when the settings point to another one."""
    name: str = database["NAME"]
    # checked on the final settings, because .env can change the name
    if not re.fullmatch(r"[a-z0-9_]+_e2e", name):
        sys.exit(f"The name of the database of the e2e tests has to end with _e2e, not {name!r}. Nothing changed.")
    return name
