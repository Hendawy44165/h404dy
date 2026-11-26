from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from sqlalchemy.orm import Session

from ..database.database import H404dyDB
from ..database.entities import Cart, Order, User
from .security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_csrf_token,
    hash_password,
    hash_token,
    verify_password,
)


class AuthError(Exception):
    def __init__(self, message: str, code: str = "AUTH_ERROR", status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class UserAlreadyExistsError(AuthError):
    def __init__(self, message: str = "User with this email already exists") -> None:
        super().__init__(message, code="USER_ALREADY_EXISTS", status_code=409)


class InvalidCredentialsError(AuthError):
    def __init__(self, message: str = "Invalid email or password") -> None:
        super().__init__(message, code="INVALID_CREDENTIALS", status_code=401)


class InvalidTokenError(AuthError):
    def __init__(self, message: str = "Invalid or expired token") -> None:
        super().__init__(message, code="INVALID_TOKEN", status_code=401)


class AlreadyAuthenticatedError(AuthError):
    def __init__(self, message: str = "User is already authenticated as a registered account") -> None:
        super().__init__(message, code="ALREADY_AUTHENTICATED", status_code=400)


@dataclass(frozen=True)
class AuthTokens:
    access_token: str
    refresh_token: str
    csrf_token: str


@dataclass(frozen=True)
class AuthResult:
    user: User
    tokens: AuthTokens
    cart: Cart | None


class AuthService:
    @staticmethod
    def issue_tokens(session: Session, user: User) -> AuthTokens:
        access_token = create_access_token(user.id, user.role, user.account_type)
        refresh_token, token_hash, expires_at = create_refresh_token(user.id)
        H404dyDB.create_session(
            session,
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        csrf_token = generate_csrf_token()
        return AuthTokens(
            access_token=access_token,
            refresh_token=refresh_token,
            csrf_token=csrf_token,
        )

    @classmethod
    def get_or_create_guest(
        cls,
        session: Session,
        *,
        current_access_token: str | None = None,
        current_refresh_token: str | None = None,
    ) -> AuthResult:
        # Check if caller already has a valid token
        user_id = None
        if current_access_token:
            payload = decode_token(current_access_token)
            if payload and payload.get("type") == "access":
                user_id = int(payload["sub"])
        if user_id is None and current_refresh_token:
            payload = decode_token(current_refresh_token)
            if payload and payload.get("type") == "refresh":
                # Check DB for valid session
                raw_jti = payload.get("jti")
                if raw_jti:
                    db_session = H404dyDB.find_valid_session(session, hash_token(raw_jti))
                    if db_session:
                        user_id = db_session.user_id

        if user_id is not None:
            user = H404dyDB.find_user_by_id(session, user_id)
            if user:
                if user.account_type != "guest":
                    raise AlreadyAuthenticatedError()
                cart = H404dyDB.get_or_create_user_cart(session, user.id)
                tokens = cls.issue_tokens(session, user)
                return AuthResult(user=user, tokens=tokens, cart=cart)

        # No valid guest session exists; create a fresh guest user
        user = H404dyDB.create_user(session, account_type="guest", role="customer")
        cart = H404dyDB.get_or_create_user_cart(session, user.id)
        tokens = cls.issue_tokens(session, user)
        return AuthResult(user=user, tokens=tokens, cart=cart)

    @classmethod
    def register(
        cls,
        session: Session,
        *,
        email: str,
        password: str,
        full_name: str | None = None,
        phone: str | None = None,
        guest_user_id: int | None = None,
    ) -> AuthResult:
        existing = H404dyDB.find_user_by_email(session, email)
        if existing:
            raise UserAlreadyExistsError()

        hashed_pw = hash_password(password)

        if guest_user_id:
            guest_user = H404dyDB.find_user_by_id(session, guest_user_id)
            if guest_user and guest_user.account_type == "guest":
                # Convert guest user in-place to retain user_id and existing cart
                guest_user.account_type = "registered"
                guest_user.email = email.strip().lower()
                guest_user.password_hash = hashed_pw
                guest_user.full_name = full_name
                guest_user.phone = phone
                session.flush()
                cart = H404dyDB.get_or_create_user_cart(session, guest_user.id)
                tokens = cls.issue_tokens(session, guest_user)
                return AuthResult(user=guest_user, tokens=tokens, cart=cart)

        # No guest session to convert; create new user
        new_user = H404dyDB.create_user(
            session,
            account_type="registered",
            role="customer",
            email=email,
            password_hash=hashed_pw,
            full_name=full_name,
            phone=phone,
        )
        cart = H404dyDB.get_or_create_user_cart(session, new_user.id)
        tokens = cls.issue_tokens(session, new_user)
        return AuthResult(user=new_user, tokens=tokens, cart=cart)

    @classmethod
    def login(
        cls,
        session: Session,
        *,
        email: str,
        password: str,
        guest_user_id: int | None = None,
    ) -> AuthResult:
        user = H404dyDB.find_user_by_email(session, email)
        if not user or not user.password_hash:
            raise InvalidCredentialsError()

        if not verify_password(password, user.password_hash):
            raise InvalidCredentialsError()

        # If a guest user_id is provided, merge its cart into this user's cart
        if guest_user_id and guest_user_id != user.id:
            guest_user = H404dyDB.find_user_by_id(session, guest_user_id)
            if guest_user and guest_user.account_type == "guest":
                H404dyDB.merge_guest_cart(session, guest_user_id=guest_user_id, target_user_id=user.id)
                # Mark guest user deleted / retired
                session.delete(guest_user)
                session.flush()

        cart = H404dyDB.get_or_create_user_cart(session, user.id)
        tokens = cls.issue_tokens(session, user)
        return AuthResult(user=user, tokens=tokens, cart=cart)

    @classmethod
    def refresh(
        cls,
        session: Session,
        *,
        refresh_token: str,
    ) -> AuthTokens:
        payload = decode_token(refresh_token)
        if not payload or payload.get("type") != "refresh":
            raise InvalidTokenError("Invalid refresh token")

        raw_jti = payload.get("jti")
        if not raw_jti:
            raise InvalidTokenError("Missing token identifier")

        token_hash = hash_token(raw_jti)
        user_session = H404dyDB.find_valid_session(session, token_hash)
        if not user_session:
            raise InvalidTokenError("Session is revoked or expired")

        user = H404dyDB.find_user_by_id(session, user_session.user_id)
        if not user:
            raise InvalidTokenError("User not found")

        # Rotate refresh token (revoke current session and issue new one)
        H404dyDB.revoke_session(session, token_hash)
        return cls.issue_tokens(session, user)

    @classmethod
    def logout(
        cls,
        session: Session,
        *,
        refresh_token: str | None,
    ) -> None:
        if not refresh_token:
            return
        payload = decode_token(refresh_token)
        if payload and payload.get("jti"):
            token_hash = hash_token(payload["jti"])
            H404dyDB.revoke_session(session, token_hash)

    @staticmethod
    def get_user_profile_and_orders(session: Session, user_id: int) -> tuple[User, Cart, list[Order]]:
        user = H404dyDB.find_user_by_id(session, user_id)
        if not user:
            raise InvalidTokenError("User not found")
        cart = H404dyDB.get_or_create_user_cart(session, user.id)
        orders = H404dyDB.orders_for_user(session, user.id)
        return user, cart, orders
