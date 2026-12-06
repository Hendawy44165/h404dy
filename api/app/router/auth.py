"""Authentication HTTP endpoints.

Exposes guest sessions, registration, login, token refresh, logout, the
current-user profile and an admin access check. Handlers translate service
results into response models, set or clear authentication cookies, and map
domain errors to HTTP status codes.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from ..config import get_access_token_expire_minutes, get_refresh_token_expire_days, get_cookie_samesite, is_cookie_secure
from ..database.entities import Cart, Order, User
from ..models.auth import (
    AuthResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UserProfileResponse,
    UserResponse,
)
from ..models.cart import CartSummary, CartSummaryItem
from ..models.order import OrderSummary, OrderSummaryItem
from ..services.auth import (
    AlreadyAuthenticatedError,
    AuthError,
    AuthResult,
    AuthService,
    AuthTokens,
    InvalidCredentialsError,
    InvalidTokenError,
    UserAlreadyExistsError,
)
from .dependencies import (
    get_current_user,
    get_current_user_optional,
    get_db,
    require_admin,
    verify_csrf,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_auth_cookies(response: Response, tokens: AuthTokens) -> None:
    """Write the access, refresh and CSRF cookies onto a response.

    Access and refresh tokens are HTTP-only; the CSRF token is deliberately
    readable by the client so it can be echoed in the ``X-CSRF-Token`` header.
    Cookie lifetime and security attributes come from the application config.

    Args:
        response: The outgoing FastAPI response to attach cookies to.
        tokens: The token bundle to store in cookies.
    """
    secure = is_cookie_secure()
    samesite = get_cookie_samesite()
    access_max_age = get_access_token_expire_minutes() * 60
    refresh_max_age = get_refresh_token_expire_days() * 86400

    response.set_cookie(
        key="access_token",
        value=tokens.access_token,
        max_age=access_max_age,
        httponly=True,
        secure=secure,
        samesite=samesite,
        path="/",
    )
    response.set_cookie(
        key="refresh_token",
        value=tokens.refresh_token,
        max_age=refresh_max_age,
        httponly=True,
        secure=secure,
        samesite=samesite,
        path="/",
    )
    response.set_cookie(
        key="csrf_token",
        value=tokens.csrf_token,
        max_age=refresh_max_age,
        httponly=False,  # Client needs to read CSRF token to put in X-CSRF-Token header
        secure=secure,
        samesite=samesite,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    """Delete the authentication cookies from the client.

    Removes ``access_token``, ``refresh_token`` and ``csrf_token`` using the
    same path, security and SameSite attributes used when they were set.

    Args:
        response: The outgoing FastAPI response from which to expire cookies.
    """
    secure = is_cookie_secure()
    samesite = get_cookie_samesite()
    for cookie_name in ("access_token", "refresh_token", "csrf_token"):
        response.delete_cookie(
            key=cookie_name,
            path="/",
            httponly=(cookie_name != "csrf_token"),
            secure=secure,
            samesite=samesite,
        )


def _serialize_cart(cart: Cart | None) -> CartSummary | None:
    """Convert a cart entity into its API summary model.

    Args:
        cart: The cart to serialize, or ``None``.

    Returns:
        A :class:`CartSummary` with per-item details and totals, or ``None``
        when no cart is supplied. Missing variant relations fall back to
        neutral placeholder names and zero price.
    """
    if not cart:
        return None
    items = []
    total_count = 0
    for item in cart.items:
        total_count += item.quantity
        p_name = item.variant.product.name if item.variant and item.variant.product else "Product"
        c_name = item.variant.color.name if item.variant and item.variant.color else "Color"
        size = item.variant.size if item.variant else "Standard"
        price = item.variant.price if item.variant else 0
        items.append(
            CartSummaryItem(
                variant_id=item.variant_id,
                product_name=p_name,
                size=size,
                color_name=c_name,
                quantity=item.quantity,
                price=price,
            )
        )
    return CartSummary(
        id=cart.id,
        user_id=cart.user_id,
        total_items=total_count,
        items=items,
    )


def _serialize_order(order: Order) -> OrderSummary:
    """Convert an order entity into its API summary model.

    Args:
        order: The order to serialize, including its line items.

    Returns:
        An :class:`OrderSummary` containing order metadata and item snapshots.
        Missing variant relations fall back to placeholder values.
    """
    items = []
    for item in order.items:
        p_name = item.variant.product.name if item.variant and item.variant.product else "Product"
        sku = item.variant.sku if item.variant else ""
        c_name = item.variant.color.name if item.variant and item.variant.color else "Color"
        size = item.variant.size if item.variant else "Standard"
        items.append(
            OrderSummaryItem(
                variant_id=item.variant_id,
                product_name=p_name,
                sku=sku,
                size=size,
                color_name=c_name,
                quantity=item.quantity,
                unit_price=item.unit_price,
                subtotal=item.unit_price * item.quantity,
            )
        )
    return OrderSummary(
        id=order.id,
        order_number=order.order_number,
        status=order.status,
        payment_method=order.payment_method,
        total_amount=order.total,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        shipping_address=order.shipping_address,
        shipping_city=order.shipping_city,
        created_at=order.created_at,
        items=items,
    )


def _serialize_user(user: User) -> UserResponse:
    """Convert a user entity into its public API representation.

    Args:
        user: The user to serialize.

    Returns:
        A :class:`UserResponse` without credentials or security fields.
    """
    return UserResponse(
        id=user.id,
        account_type=user.account_type,
        role=user.role,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        created_at=user.created_at,
    )


@router.post("/guest", response_model=AuthResponse)
def guest_endpoint(
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> AuthResponse:
    """Initialize or resume a guest session.

    HTTP: ``POST /auth/guest``. No authentication is required. If the request
    already carries a valid guest access/refresh token, that guest is reused;
    otherwise a new guest user and cart are created.

    Args:
        request: The incoming request, used to read existing auth cookies.
        response: The outgoing response, used to set new auth cookies.
        db: The request-scoped database session.

    Returns:
        An :class:`AuthResponse` containing the guest user, cart summary and a
        confirmation message.

    Raises:
        HTTPException: 400 if the caller is already authenticated as a
            registered account; 500 for unexpected failures.
    """
    access_cookie = request.cookies.get("access_token")
    refresh_cookie = request.cookies.get("refresh_token")
    try:
        result = AuthService.get_or_create_guest(
            db,
            current_access_token=access_cookie,
            current_refresh_token=refresh_cookie,
        )
    except AlreadyAuthenticatedError as err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err.message)
    except Exception as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))

    _set_auth_cookies(response, result.tokens)
    db.commit()
    return AuthResponse(
        user=_serialize_user(result.user),
        cart=_serialize_cart(result.cart),
        message="Guest session initialized",
    )


@router.post("/register", response_model=AuthResponse, dependencies=[Depends(verify_csrf)])
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_current_user_optional)] = None,
) -> AuthResponse:
    """Register a new account or upgrade an existing guest.

    HTTP: ``POST /auth/register``. Requires a valid CSRF token. When the
    caller is a guest, that guest account is converted in place so its cart
    carries over; otherwise a new registered user is created.

    Args:
        payload: Validated registration fields (email, password, name, phone).
        request: The incoming request.
        response: The outgoing response, used to set auth cookies.
        db: The request-scoped database session.
        current_user: The optionally-authenticated caller, used to detect a
            guest account for conversion.

    Returns:
        An :class:`AuthResponse` containing the registered user, cart summary
        and a confirmation message.

    Raises:
        HTTPException: 409 if the email is already registered; 400 for other
            validation or registration failures.
    """
    guest_id = current_user.id if current_user and current_user.account_type == "guest" else None
    try:
        result = AuthService.register(
            db,
            email=payload.email,
            password=payload.password,
            full_name=payload.full_name,
            phone=payload.phone,
            guest_user_id=guest_id,
        )
        db.commit()
    except UserAlreadyExistsError as err:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=err.message)
    except Exception as err:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err))

    _set_auth_cookies(response, result.tokens)
    return AuthResponse(
        user=_serialize_user(result.user),
        cart=_serialize_cart(result.cart),
        message="Registration successful",
    )


@router.post("/login", response_model=AuthResponse, dependencies=[Depends(verify_csrf)])
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_current_user_optional)] = None,
) -> AuthResponse:
    """Authenticate a user and start a session.

    HTTP: ``POST /auth/login``. Requires a valid CSRF token. If the caller is
    a guest, that guest's cart is merged into the authenticated account and
    the guest record is retired.

    Args:
        payload: Validated login credentials.
        request: The incoming request.
        response: The outgoing response, used to set auth cookies.
        db: The request-scoped database session.
        current_user: The optionally-authenticated caller, used to detect a
            guest account whose cart should be merged.

    Returns:
        An :class:`AuthResponse` containing the user, cart summary and a
        confirmation message.

    Raises:
        HTTPException: 401 for invalid email/password; 400 for other failures.
    """
    guest_id = current_user.id if current_user and current_user.account_type == "guest" else None
    try:
        result = AuthService.login(
            db,
            email=payload.email,
            password=payload.password,
            guest_user_id=guest_id,
        )
        db.commit()
    except InvalidCredentialsError as err:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=err.message)
    except Exception as err:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err))

    _set_auth_cookies(response, result.tokens)
    return AuthResponse(
        user=_serialize_user(result.user),
        cart=_serialize_cart(result.cart),
        message="Login successful",
    )


@router.post("/refresh", response_model=MessageResponse, dependencies=[Depends(verify_csrf)])
def refresh_tokens(
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    """Rotate the refresh token and issue a new token pair.

    HTTP: ``POST /auth/refresh``. Requires a valid CSRF token and a
    ``refresh_token`` cookie. On success the old session is revoked and new
    access, refresh and CSRF cookies are set.

    Args:
        request: The incoming request, read for the refresh cookie.
        response: The outgoing response, used to set or clear auth cookies.
        db: The request-scoped database session.

    Returns:
        A :class:`MessageResponse` confirming the refresh.

    Raises:
        HTTPException: 401 if the refresh token is missing, invalid, revoked or
            expired; 400 for other failures. Auth cookies are cleared on error.
    """
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing")

    try:
        new_tokens = AuthService.refresh(db, refresh_token=refresh_token)
        db.commit()
    except InvalidTokenError as err:
        db.rollback()
        _clear_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=err.message)
    except Exception as err:
        db.rollback()
        _clear_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(err))

    _set_auth_cookies(response, new_tokens)
    return MessageResponse(message="Tokens refreshed successfully")


@router.post("/logout", response_model=MessageResponse, dependencies=[Depends(verify_csrf)])
def logout(
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    """End the current session and clear authentication cookies.

    HTTP: ``POST /auth/logout``. Requires a valid CSRF token. The refresh
    token's session is revoked when present; any failure is swallowed so the
    client can always complete logout. Auth cookies are removed regardless.

    Args:
        request: The incoming request, read for the refresh cookie.
        response: The outgoing response, used to clear auth cookies.
        db: The request-scoped database session.

    Returns:
        A :class:`MessageResponse` confirming logout.
    """
    refresh_token = request.cookies.get("refresh_token")
    try:
        AuthService.logout(db, refresh_token=refresh_token)
        db.commit()
    except Exception:
        db.rollback()

    _clear_auth_cookies(response)
    return MessageResponse(message="Logged out successfully")


@router.get("/me", response_model=UserProfileResponse)
def get_current_profile(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProfileResponse:
    """Return the authenticated user's profile, cart and order history.

    HTTP: ``GET /auth/me``. Requires authentication.

    Args:
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        A :class:`UserProfileResponse` with the serialized user, cart summary
        and order summaries.

    Raises:
        HTTPException: 401 if the user is no longer found (surfaced by the
            authentication dependency).
    """
    user, cart, orders = AuthService.get_user_profile_and_orders(db, current_user.id)
    return UserProfileResponse(
        user=_serialize_user(user),
        cart=_serialize_cart(cart),
        orders=[_serialize_order(o) for o in orders],
    )


@router.get("/admin/check", response_model=MessageResponse)
def admin_check(
    admin_user: Annotated[User, Depends(require_admin)],
) -> MessageResponse:
    """Confirm that the caller has administrator privileges.

    HTTP: ``GET /auth/admin/check``. Requires an authenticated admin user via
    the :func:`require_admin` dependency.

    Args:
        admin_user: The authenticated administrator.

    Returns:
        A :class:`MessageResponse` naming the verified admin user.

    Raises:
        HTTPException: 403 if the caller is not an administrator.
    """
    return MessageResponse(message=f"Admin access verified for user {admin_user.id}")
