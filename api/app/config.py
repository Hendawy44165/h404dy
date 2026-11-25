import os


def get_database_url() -> str:
    value = os.getenv("DATABASE_URL").strip()
    if not value:
        raise RuntimeError("DATABASE_URL is required")
    return value


def get_jwt_secret() -> str:
    return os.getenv("JWT_SECRET_KEY")


def get_jwt_algorithm() -> str:
    return os.getenv("JWT_ALGORITHM")


def get_access_token_expire_minutes() -> int:
    return int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES"))


def get_refresh_token_expire_days() -> int:
    return int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS"))


def is_cookie_secure() -> bool:
    env = os.getenv("APP_ENV").strip().lower()
    if env in {"production", "prod"}:
        return True
    return os.getenv("COOKIE_SECURE").strip().lower() in {"1", "true", "yes"}


def get_cookie_samesite() -> str:
    return os.getenv("COOKIE_SAMESITE")
