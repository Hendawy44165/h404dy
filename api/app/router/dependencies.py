"""Shared FastAPI dependencies.

Provides reusable dependencies for the router layer: database session
lifecycle, access-token extraction from cookies, optional and required
authentication, registered-account and admin authorization, and CSRF
validation for state-changing requests.
"""

from __future__ import annotations

from typing import Annotated, Generator

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..database.database import H404dyDB, get_session
from ..database.entities import User
from ..services.security import decode_token, verify_csrf_token


def get_db() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for the duration of a request.

    Delegates to :func:`app.database.database.get_session`, which yields a
    session and guarantees cleanup/closure when the request finishes.

    Yields:
        Session: The request-scoped database session.
    """
    yield from get_session()


def get_token_from_cookie(request: Request, cookie_name: str = "access_token") -> str | None:
    """Read a token value from the incoming request cookies.

    Args:
        request: The current FastAPI request.
        cookie_name: Name of the cookie to read. Defaults to ``"access_token"``.

    Returns:
        The cookie value if present, otherwise ``None``.
    """
    return request.cookies.get(cookie_name)


def get_current_user_optional(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> User | None:
    """Resolve the authenticated user from the access-token cookie, if any.

    The token must be a valid access token (not refresh) and its ``sub`` claim
    must map to an existing user.

    Args:
        request: The current FastAPI request, used to read the cookie.
        db: The request-scoped database session.

    Returns:
        The matching :class:`User`, or ``None`` when no valid access token is
        present or the token is malformed/expired.
    """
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
    """Require an authenticated user.

    Args:
        current_user: The optionally-resolved user from
            :func:`get_current_user_optional`.

    Returns:
        The authenticated :class:`User`.

    Raises:
        HTTPException: 401 if no valid authenticated user is present.
    """
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"X-Auth-Reason": "AUTH_REQUIRED"},
        )
    return current_user


def require_authenticated(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Require a registered (non-guest) account.

    Args:
        current_user: The authenticated user from :func:`get_current_user`.

    Returns:
        The authenticated :class:`User` whose ``account_type`` is
        ``"registered"``.

    Raises:
        HTTPException: 401 if the user is a guest account.
    """
    if current_user.account_type != "registered":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Registered account required",
            headers={"X-Auth-Reason": "REGISTERED_REQUIRED"},
        )
    return current_user


def require_admin(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Require an authenticated administrator.

    Args:
        current_user: The authenticated user from :func:`get_current_user`.

    Returns:
        The authenticated :class:`User` whose ``role`` is ``"admin"``.

    Raises:
        HTTPException: 403 if the user lacks admin privileges.
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
            headers={"X-Auth-Reason": "ADMIN_REQUIRED"},
        )
    return current_user


def verify_csrf(request: Request) -> None:
    """Validate the CSRF token on state-changing requests.

    Only ``POST``, ``PUT``, ``PATCH`` and ``DELETE`` requests are checked. The
    ``X-CSRF-Token`` header must be present and match the ``csrf_token``
    cookie using a constant-time comparison.

    Args:
        request: The current FastAPI request.

    Raises:
        HTTPException: 403 if the CSRF header or cookie is missing or the
        values do not match.
    """
    # State-modifying HTTP methods require CSRF validation
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        header_csrf = request.headers.get("X-CSRF-Token")
        cookie_csrf = request.cookies.get("csrf_token")
        if not verify_csrf_token(header_csrf, cookie_csrf):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token missing or invalid",
            )
