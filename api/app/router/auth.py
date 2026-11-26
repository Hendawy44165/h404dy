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
                subtotal=item.subtotal,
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
    return MessageResponse(message=f"Admin access verified for user {admin_user.id}")
