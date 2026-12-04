"""Environment-driven configuration helpers for the H404DY API.

The module centralizes access to the environment variables that control
database connectivity, JWT signing, cookie behavior and token lifetimes.
Values are read from ``os.environ`` on each call so deployments and tests can
override them without reimporting the module.
"""

import os

ALLOWED_SYMMETRIC_JWT_ALGORITHMS = frozenset({"HS256", "HS384", "HS512"})


def get_database_url() -> str:
    """Return the SQLAlchemy database URL from ``DATABASE_URL``.

    Returns:
        str: The trimmed database connection string.

    Raises:
        RuntimeError: If ``DATABASE_URL`` is missing or empty.
    """
    value = os.getenv("DATABASE_URL")
    if not value:
        raise RuntimeError("DATABASE_URL is required")
    return value.strip()


def get_jwt_secret() -> str:
    """Return the JWT signing secret from ``JWT_SECRET_KEY``.

    Returns:
        str: The configured secret value, or ``None`` when the variable is
        unset despite the declared return type.
    """
    return os.getenv("JWT_SECRET_KEY")


def get_jwt_algorithm() -> str:
    """Return the validated JWT signing algorithm.

    Reads ``JWT_ALGORITHM`` and verifies it is one of the supported symmetric
    algorithms in :data:`ALLOWED_SYMMETRIC_JWT_ALGORITHMS`.

    Returns:
        str: The trimmed, validated algorithm name.

    Raises:
        RuntimeError: If the variable is missing or names an unsupported
            algorithm.
    """
    value = os.getenv("JWT_ALGORITHM")
    if not value:
        raise RuntimeError("JWT_ALGORITHM is required")
    algorithm = value.strip()
    if algorithm.upper() not in ALLOWED_SYMMETRIC_JWT_ALGORITHMS:
        raise RuntimeError(f"Unsupported JWT_ALGORITHM: {algorithm!r}")
    return algorithm


def get_access_token_expire_minutes() -> int:
    """Return the access-token lifetime in minutes.

    Converts the ``ACCESS_TOKEN_EXPIRE_MINUTES`` environment value to an int.

    Returns:
        int: The configured access-token lifetime in minutes.

    Raises:
        TypeError: If the variable is unset.
        ValueError: If the value is not a valid integer.
    """
    return int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES"))


def get_refresh_token_expire_days() -> int:
    """Return the refresh-token lifetime in days.

    Converts the ``REFRESH_TOKEN_EXPIRE_DAYS`` environment value to an int.

    Returns:
        int: The configured refresh-token lifetime in days.

    Raises:
        TypeError: If the variable is unset.
        ValueError: If the value is not a valid integer.
    """
    return int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS"))


def is_cookie_secure() -> bool:
    """Decide whether auth cookies should carry the ``Secure`` flag.

    Returns ``True`` automatically when ``APP_ENV`` is ``production`` or
    ``prod``; otherwise it honors a truthy ``COOKIE_SECURE`` value
    (``1``/``true``/``yes``).

    Returns:
        bool: Whether cookies should be marked secure.
    """
    env = os.getenv("APP_ENV").strip().lower()
    if env in {"production", "prod"}:
        return True
    return os.getenv("COOKIE_SECURE").strip().lower() in {"1", "true", "yes"}


def get_cookie_samesite() -> str:
    """Return the ``SameSite`` policy for auth cookies.

    Returns:
        str: The raw value of ``COOKIE_SAMESITE`` (for example ``lax`` or
        ``none``), or ``None`` when unset.
    """
    return os.getenv("COOKIE_SAMESITE")
