"""Brings the data of the e2e tests back to the seed, while their API is running. Keeps the tables."""
import subprocess
import sys

from sqlalchemy import text

import app.models
from app.setup.database import Base, engine
from scripts.database._e2e import e2e_database_name

e2e_database_name()

tables: str = ", ".join(table.name for table in Base.metadata.sorted_tables)
with engine.begin() as connection:
    connection.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))

sys.exit(subprocess.run([sys.executable, "run", "database/seed"]).returncode)
