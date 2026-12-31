from pathlib import Path
from pyaml_env import parse_config 
from box import Box
BASE_DIR = Path(__file__).resolve().parent.parent.parent


def is_enabled(name: str, value) -> bool:
    # values from environment variables are strings
    text = str(value).strip().lower()
    if text not in ("true", "false"):
        raise ValueError(f"{name} must be true or false, not {text!r}")
    return text == "true"


config = parse_config(BASE_DIR /'config'/'settings.yml', raise_if_na=True)
server = config.pop('server')
database = config.pop('database')
database["DATABASE_URL"] = database['ENGINE']+\
    "://"+database['USER']+":"+database['PASSWORD']+"@"+\
        database["HOST"]+":"+database["PORT"]+"/"+database["NAME"]  
logger = config.pop('logger')
logger["hide_parameters"] = is_enabled("logger.hide_parameters", logger["hide_parameters"])
debug: bool = is_enabled("debug", config["debug"])
auto_console = config["auto_console"]
secret_keys = config["secret_keys"]
auth = config["auth"]
