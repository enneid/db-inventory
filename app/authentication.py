from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import schemes
from app.libs.crypto import verify_hash
from app.models.user import User
from app.setup.database import db_session
from app.setup.settings import auth, secret_keys

SECRET_KEY = secret_keys["secret"]
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(auth["token_expire_minutes"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")


class Token(BaseModel):
    access_token: str
    token_type: str


def authenticate_user(db: Session, username: str, password: str) -> User | None:
    # usernames are stored uppercased (User.convert_upper)
    user = db.scalar(select(User).where(User.username == username.upper()))
    if user is None or not user.active:
        return None
    if not verify_hash(password, user.encrypted_password):
        return None
    return user


def create_access_token(user: User) -> str:
    expire = datetime.now(UTC) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(user.id), "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(db_session)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise credentials_exception
    user = db.get(User, user_id)
    if user is None or not user.active:
        raise credentials_exception
    return user



auth_router = APIRouter(tags=["auth"])


@auth_router.post("/token", response_model=Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(db_session)):
    user = authenticate_user(db, form_data.username, form_data.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {"access_token": create_access_token(user), "token_type": "bearer"}


@auth_router.get("/users/me/", response_model=schemes.User)
def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user