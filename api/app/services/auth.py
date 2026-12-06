"""Authentication service layer.

Implements the domain rules for guest sessions, registration, login, token
refresh/rotation and logout. The service issues access, refresh and CSRF
tokens, persists refresh sessions, converts guest accounts on registration,
merges guest carts on login, and loads user profiles with their orders. It
does not commit transactions; callers (HTTP handlers) control commit/rollback.
"""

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
    """Base exception for authentication-related failures.

    Carries a human-readable message, a stable machine-readable code and the
    HTTP status code that the router layer should return.
    """

    def __init__(self, message: str, code: str = "AUTH_ERROR", status_code: int = 400) -> None:
        """Initialize the authentication error.

        Args:
            message: Human-readable error description.
            code: Stable machine-readable error code.
            status_code: HTTP status code suggested for this error.
        """
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class UserAlreadyExistsError(AuthError):
    """Raised when registering an email that is already in use."""

    def __init__(self, message: str = "User with this email already exists") -> None:
        """Initialize the error with a 409 conflict status.

        Args:
            message: Human-readable error description.
        """
        super().__init__(message, code="USER_ALREADY_EXISTS", status_code=409)


class InvalidCredentialsError(AuthError):
    """Raised when login credentials do not match a user."""

    def __init__(self, message: str = "Invalid email or password") -> None:
        """Initialize the error with a 401 status.

        Args:
            message: Human-readable error description.
        """
        super().__init__(message, code="INVALID_CREDENTIALS", status_code=401)


class InvalidTokenError(AuthError):
    """Raised when a token is malformed, expired, revoked, or orphaned."""

    def __init__(self, message: str = "Invalid or expired token") -> None:
        """Initialize the error with a 401 status.

        Args:
            message: Human-readable error description.
        """
        super().__init__(message, code="INVALID_TOKEN", status_code=401)


class AlreadyAuthenticatedError(AuthError):
    """Raised when a guest endpoint is called by a registered account."""

    def __init__(self, message: str = "User is already authenticated as a registered account") -> None:
        """Initialize the error with a 400 status.

        Args:
            message: Human-readable error description.
        """
        super().__init__(message, code="ALREADY_AUTHENTICATED", status_code=400)


@dataclass(frozen=True)
class AuthTokens:
    """Immutable bundle of tokens issued for an authenticated session.

    Attributes:
        access_token: Encoded short-lived JWT access token.
        refresh_token: Encoded refresh token containing a session identifier.
        csrf_token: Opaque token the client echoes in the request header.
    """

    access_token: str
    refresh_token: str
    csrf_token: str


@dataclass(frozen=True)
class AuthResult:
    """Immutable result of an authentication operation.

    Attributes:
        user: The authenticated or newly created user.
        tokens: The freshly issued token bundle.
        cart: The user's cart, when one could be resolved, otherwise ``None``.
    """

    user: User
    tokens: AuthTokens
    cart: Cart | None


class AuthService:
    """Stateless service implementing authentication and session rules."""

    @staticmethod
    def issue_tokens(session: Session, user: User) -> AuthTokens:
        """Issue an access/refresh/CSRF token bundle and persist the session.

        The refresh token is stored as a hashed session record so it can be
        revoked later.

        Args:
            session: The active database session.
            user: The user the tokens are issued for.

        Returns:
            An :class:`AuthTokens` bundle for the user.
        """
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
        """Create a new guest session or resume an existing guest.

        A valid access token takes precedence; otherwise a valid, persisted
        refresh session is used. If the resolved user is a registered account,
        the operation is rejected. When no usable session exists, a new guest
        user and cart are created.

        Args:
            session: The active database session.
            current_access_token: Optional access token from the request cookie.
            current_refresh_token: Optional refresh token from the request
                cookie.

        Returns:
            An :class:`AuthResult` with the guest user, new tokens and cart.

        Raises:
            AlreadyAuthenticatedError: If the resolved user is not a guest.
        """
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
        """Register a new account or convert a guest account in place.

        Validates that the email is unused, hashes the password, and either
        upgrades the provided guest (preserving its user id and cart) or
        creates a fresh registered customer. Issued sessions are added to the
        current transaction.

        Args:
            session: The active database session.
            email: The registration email; normalized on guest conversion.
            password: The plaintext password to hash.
            full_name: Optional display name.
            phone: Optional phone number.
            guest_user_id: Optional id of a guest user to upgrade.

        Returns:
            An :class:`AuthResult` with the registered user, tokens and cart.

        Raises:
            UserAlreadyExistsError: If the email is already registered.
        """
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
        """Authenticate a registered user by email and password.

        When a different guest user id is supplied, that guest's cart is merged
        into the authenticated user's cart and the guest record is deleted.

        Args:
            session: The active database session.
            email: The login email.
            password: The plaintext password to verify.
            guest_user_id: Optional guest user whose cart should be merged.

        Returns:
            An :class:`AuthResult` with the user, new tokens and cart.

        Raises:
            InvalidCredentialsError: If the user does not exist, has no
                password set, or the password does not match.
        """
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
        """Rotate a refresh token and issue a new token bundle.

        Validates the token type and signature, confirms the backing session is
        still valid, revokes that session, and issues fresh tokens.

        Args:
            session: The active database session.
            refresh_token: The encoded refresh token from the client.

        Returns:
            A new :class:`AuthTokens` bundle.

        Raises:
            InvalidTokenError: If the token is not a refresh token, lacks a
                session identifier, has no valid session, or references a
                missing user.
        """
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
        """Revoke the session associated with a refresh token.

        Missing or invalid tokens are ignored so logout is always idempotent.

        Args:
            session: The active database session.
            refresh_token: The encoded refresh token, or ``None``.
        """
        if not refresh_token:
            return
        payload = decode_token(refresh_token)
        if payload and payload.get("jti"):
            token_hash = hash_token(payload["jti"])
            H404dyDB.revoke_session(session, token_hash)

    @staticmethod
    def get_user_profile_and_orders(session: Session, user_id: int) -> tuple[User, Cart, list[Order]]:
        """Load a user together with their cart and orders.

        Args:
            session: The active database session.
            user_id: The id of the user to load.

        Returns:
            A tuple of ``(user, cart, orders)``; the cart is created if absent.

        Raises:
            InvalidTokenError: If no user exists with the given id.
        """
        user = H404dyDB.find_user_by_id(session, user_id)
        if not user:
            raise InvalidTokenError("User not found")
        cart = H404dyDB.get_or_create_user_cart(session, user.id)
        orders = H404dyDB.orders_for_user(session, user.id)
        return user, cart, orders
