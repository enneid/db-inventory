from sqlalchemy import create_engine, pool
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from .settings import database as  _database_settings, logger as _logger_settings



SQLALCHEMY_DATABASE_URL = _database_settings["DATABASE_URL"]
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, hide_parameters=_logger_settings["hide_parameters"]#, connect_args={"check_same_thread": False}
    # , poolclass=pool.NullPool
)
SessionLocal = sessionmaker(autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def create_session():
    return SessionLocal()

__all__ = ['Base', 'db_session', 'SessionLocal', 'create_session']        