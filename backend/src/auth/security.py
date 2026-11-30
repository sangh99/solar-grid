from datetime import timedelta
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from ..config import ALGORITHM, SECRET_KEY, TOKEN_MINUTES, utcnow
from ..db import get_db
from ..models import User
from .roles import ADMIN, APPLICANT

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def hash_password(raw: str) -> str:
    return pwd.hash(raw)


def verify_password(raw: str, hashed: str) -> bool:
    return pwd.verify(raw, hashed)


def create_token(user: User) -> str:
    payload = {"sub": str(user.id), "role": user.role,
               "exp": utcnow() + timedelta(minutes=TOKEN_MINUTES)}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def auth_error() -> HTTPException:
    # Same message for unknown user and wrong password: AC-1.2.
    return HTTPException(status_code=401, detail={
        "error": {"code": "AUTH_INVALID", "status": 401,
                  "message": "Username and password did not match.",
                  "detail": "For your security we cannot say which field was wrong.",
                  "fields": {}}})


def current_user(request: Request,
                 token: Annotated[str | None, Depends(oauth2)],
                 db: Annotated[Session, Depends(get_db)]) -> User:
    token = token or request.cookies.get("session")
    if not token:
        raise HTTPException(status_code=401, detail={
            "error": {"code": "AUTH_REQUIRED", "status": 401,
                      "message": "Sign in to continue.", "detail": None, "fields": {}}})
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail={
            "error": {"code": "AUTH_REQUIRED", "status": 401,
                      "message": "Sign in to continue.", "detail": None, "fields": {}}})
    user = db.get(User, user_id)
    if user is None:
        raise auth_error()
    return user


def require_role(*roles: str):
    def guard(user: Annotated[User, Depends(current_user)]) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail={
                "error": {"code": "FORBIDDEN", "status": 403,
                          "message": "You do not have access to this resource.",
                          "detail": f"Requires role: {' or '.join(roles)}.", "fields": {}}})
        return user
    return guard


require_admin = require_role(ADMIN)
require_applicant = require_role(APPLICANT)
