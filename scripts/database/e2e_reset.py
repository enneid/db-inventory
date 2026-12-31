"""Builds the tables of the e2e tests from scratch: drop, init and migrate. The tests add the data with e2e_seed."""
import os
import subprocess
import sys

import psycopg2

from app.setup.settings import database
from scripts.database._e2e import e2e_database_name

NAME: str = e2e_database_name()

connection = psycopg2.connect(database="postgres", user=database["USER"], password=database["PASSWORD"],
                              host=database["HOST"], port=database["PORT"])
try:
    connection.autocommit = True  # a database can not be dropped in a transaction
    cursor = connection.cursor()
    # an API left by an interrupted run would block the drop
    cursor.execute("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s", (NAME,))
    cursor.execute(f"DROP DATABASE IF EXISTS {NAME}")
finally:
    connection.close()

environment: dict[str, str] = {**os.environ, "DB_INVENTORY_AUTO_CONSOLE_ANSWER": "yes"}
for step in ("database/init", "database/migrate"):
    result = subprocess.run([sys.executable, "run", step], env=environment)
    if result.returncode != 0: sys.exit(result.returncode)
