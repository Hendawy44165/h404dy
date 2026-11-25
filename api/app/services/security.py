from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

from ..config import (
    get_access_token_expire_minutes,
    get_jwt_algorithm,
    get_jwt_secret,
    get_refresh_token_expire_days,
)

# Password hashing using Argon2
password_hash_helper = PasswordHash((Argon2Hasher(),))


def hash_password(password: str) -> str:
    return password_hash_helper.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return password_hash_helper.verify(plain_password, hashed_password)


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def verify_csrf_token(header_token: str | None, cookie_token: str | None) -> bool:
    if not header_token or not cookie_token:
        return False
    return hmac.compare_digest(header_token, cookie_token)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_access_token(user_id: int, role: str, account_type: str) -> str:
    now = datetime.now(UTC)
    expires = now + timedelta(minutes=get_access_token_expire_minutes())
    payload = {
        "sub": str(user_id),
        "role": role,
        "account_type": account_type,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=get_jwt_algorithm())


def create_refresh_token(user_id: int) -> tuple[str, str, datetime]:
    """Returns (token_string, token_hash, expires_at)."""
    now = datetime.now(UTC)
    expires = now + timedelta(days=get_refresh_token_expire_days())
    raw_token = secrets.token_urlsafe(48)
    token_hash = hash_token(raw_token)
    payload = {
        "sub": str(user_id),
        "jti": raw_token,
        "type": "refresh",
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
    }
    encoded = jwt.encode(payload, get_jwt_secret(), algorithm=get_jwt_algorithm())
    return encoded, token_hash, expires


def decode_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, get_jwt_secret(), algorithms=[get_jwt_algorithm()])
    except (jwt.PyJWTError, ValueError):
        return None
