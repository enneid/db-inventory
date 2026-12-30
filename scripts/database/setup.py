"""The database for the first start: init, migrate and seed. An existing database is left as it is."""
import subprocess
import sys

import psycopg2

from app.setup.settings import database

STEPS: tuple[str, ...] = ("database/init", "database/migrate", "database/seed")


def database_exists() -> bool:
    connection = psycopg2.connect(database="postgres", user=database["USER"], password=database["PASSWORD"],
                                  host=database["HOST"], port=database["PORT"])
    try:
        cursor = connection.cursor()
        cursor.execute("SELECT 1 FROM pg_database WHERE datname = %s", (database["NAME"],))
        return cursor.fetchone() is not None
    finally:
        connection.close()


if database_exists():
    print(f"Database {database['NAME']} already exists, nothing changed. Start the application with: yarn start")
    sys.exit()

for step in STEPS:
    # separate processes: alembic turns off the loggers of the process it runs in
    result = subprocess.run([sys.executable, "run", step])
    if result.returncode != 0 and step == STEPS[0]:
        sys.exit("The database was not created. Run yarn setup again to try once more.")
    if result.returncode != 0:
        sys.exit(f"{step} failed. When it is fixed, run by hand: {', '.join(STEPS[STEPS.index(step):])}")

print("Ready. Start the application with: yarn start")
