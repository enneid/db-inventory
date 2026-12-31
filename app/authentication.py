from datetime import UTC, datetime, timedelta

import typing

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import schemes
from app.libs.action_log import log_action, log_failed_login
from app.libs.crypto import verify_hash
from app.libs.validators import UNSAVABLE
from app.models.user import User
from app.setup.database import db_session
from app.setup.settings import auth, is_enabled, secret_keys

SECRET_KEY = secret_keys["secret"]
ALGORITHM = "HS256"
ACCESS_TOKEN_LIFETIME = timedelta(minutes=int(auth["token_expire_minutes"]))
REFRESH_TOKEN_LIFETIME = timedelta(days=int(auth["refresh_token_expire_days"]))

# prefixed, because cookies are shared by all applications on the same host, whatever their port
ACCESS_COOKIE = "db_inventory_access_token"
REFRESH_COOKIE = "db_inventory_refresh_token"
# the refresh token is sent only to the endpoints that need it
REFRESH_COOKIE_PATH = "/auth"

TokenType = typing.Literal["access", "refresh"]

# auto_error is off, because the token may also come in a cookie
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)


COOKIE_HTTPONLY = is_enabled("auth.cookie_httponly", auth["cookie_httponly"])
COOKIE_SECURE = is_enabled("auth.cookie_secure", auth["cookie_secure"])


class Token(BaseModel):
    access_token: str
    token_type: str


class Credentials(BaseModel):
    username: str
    password: str


def unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def authenticate_user(db: Session, username: str, password: str) -> User | None:
    # the query could not be sent
    if UNSAVABLE.search(username): return None
    # usernames are stored uppercased (User.convert_upper)
    user = db.scalar(select(User).where(User.username == username.upper()))
    if user is None or not user.active:
        return None
    if not verify_hash(password, user.encrypted_password):
        return None
    return user


def log_in(db: Session, username: str, password: str) -> User:
    user = authenticate_user(db, username, password)
    if user is None:
        log_failed_login(username)
        raise unauthorized("Incorrect username or password")
    log_action(user, "login")
    return user


def create_token(user: User, type: TokenType, lifetime: timedelta) -> str:
    payload = {"sub": str(user.id), "exp": datetime.now(UTC) + lifetime, "type": type}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def create_access_token(user: User) -> str:
    return create_token(user, "access", ACCESS_TOKEN_LIFETIME)


def create_refresh_token(user: User) -> str:
    return create_token(user, "refresh", REFRESH_TOKEN_LIFETIME)


def user_from_token(db: Session, token: str | None, type: TokenType) -> User:
    if not token:
        raise unauthorized("Not authenticated")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise unauthorized("Could not validate credentials")
    # without this check the long-lived refresh token would work as an access token
    if payload.get("type") != type:
        raise unauthorized("Could not validate credentials")
    user = db.get(User, user_id)
    if user is None or not user.active:
        raise unauthorized("Could not validate credentials")
    return user


def get_current_user(token: str | None = Depends(oauth2_scheme),
                     access_token: str | None = Cookie(default=None, alias=ACCESS_COOKIE, include_in_schema=False),
                     db: Session = Depends(db_session)) -> User:
    return user_from_token(db, token or access_token, "access")


def start_session(response: Response, user: User) -> schemes.UserSession:
    response.set_cookie(ACCESS_COOKIE, create_access_token(user), max_age=int(ACCESS_TOKEN_LIFETIME.total_seconds()),
                        path="/", httponly=COOKIE_HTTPONLY, secure=COOKIE_SECURE, samesite="strict")
    response.set_cookie(REFRESH_COOKIE, create_refresh_token(user), max_age=int(REFRESH_TOKEN_LIFETIME.total_seconds()),
                        path=REFRESH_COOKIE_PATH, httponly=True, secure=COOKIE_SECURE, samesite="strict")
    return schemes.UserSession(**schemes.User.model_validate(user).model_dump(),
                               expires_in=int(ACCESS_TOKEN_LIFETIME.total_seconds()))


auth_router = APIRouter(tags=["auth"])


@auth_router.post("/token", response_model=Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(db_session)):
    user = log_in(db, form_data.username, form_data.password)
    return {"access_token": create_access_token(user), "token_type": "bearer"}


@auth_router.get("/users/me/", response_model=schemes.User)
def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user


# --- sessions in cookies, used by the web client ---

@auth_router.post("/auth/login", response_model=schemes.UserSession)
def login(credentials: Credentials, response: Response, db: Session = Depends(db_session)) -> schemes.UserSession:
    user = log_in(db, credentials.username, credentials.password)
    return start_session(response, user)


@auth_router.post("/auth/refresh", response_model=schemes.UserSession)
def refresh(response: Response,
            refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE, include_in_schema=False),
            db: Session = Depends(db_session)) -> schemes.UserSession:
    user = user_from_token(db, refresh_token, "refresh")
    return start_session(response, user)


@auth_router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    response.delete_cookie(ACCESS_COOKIE, path="/", httponly=COOKIE_HTTPONLY, secure=COOKIE_SECURE, samesite="strict")
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH, httponly=True, secure=COOKIE_SECURE, samesite="strict")
