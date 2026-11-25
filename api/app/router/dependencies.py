from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..database.database import H404dyDB, get_session
from ..database.entities import User
from ..services.security import decode_token, verify_csrf_token


def get_db() -> Session:
    session = get_session()
    try:
        yield session
    finally:
        session.close()


def get_token_from_cookie(request: Request, cookie_name: str = "access_token") -> str | None:
    return request.cookies.get(cookie_name)


def get_current_user_optional(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> User | None:
    token = get_token_from_cookie(request, "access_token")
    if not token:
        return None
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None
    try:
        user_id = int(payload["sub"])
    except (ValueError, KeyError):
        return None
    return H404dyDB.find_user_by_id(db, user_id)


def get_current_user(
    current_user: Annotated[User | None, Depends(get_current_user_optional)],
) -> User:
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    return current_user


def require_authenticated(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    if current_user.account_type != "registered":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Registered account required",
        )
    return current_user


def require_admin(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return current_user


def verify_csrf(request: Request) -> None:
    # State-modifying HTTP methods require CSRF validation
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        header_csrf = request.headers.get("X-CSRF-Token")
        cookie_csrf = request.cookies.get("csrf_token")
        if not verify_csrf_token(header_csrf, cookie_csrf):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token missing or invalid",
            )
