from passlib.context import CryptContext

from app.libs.validators import UNSAVABLE

__pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# the limit of bcrypt
MAX_PASSWORD_BYTES: int = 72


def can_be_hashed(password: str) -> bool:
    return UNSAVABLE.search(password) is None and len(password.encode()) <= MAX_PASSWORD_BYTES


def create_hash(password):
    return __pwd_context.hash(password)

def verify_hash(password: str, hash: str) -> bool:
    # bcrypt raises an error for such a password; nobody can have it, so it is just wrong
    return can_be_hashed(password) and __pwd_context.verify(password, hash)
