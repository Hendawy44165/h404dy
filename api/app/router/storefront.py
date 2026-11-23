import os
import uuid
from typing import Any, Literal

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Query, Response
from sqlalchemy.orm import Session

from ..models.storefront import CartItemInput, CheckoutInput, ProductQuery, QuantityInput
from ..database.database import get_session
from ..services.storefront import StorefrontError, StorefrontService

router = APIRouter()
CART_COOKIE = "h4_cart"
CART_COOKIE_MAX_AGE = 180 * 24 * 60 * 60


def _set_cart_cookie(response: Response, token: str) -> None:
    app_environment = os.getenv("APP_ENV", "production").strip().lower()
    response.set_cookie(
        CART_COOKIE,
        token,
        max_age=CART_COOKIE_MAX_AGE,
        httponly=True,
        secure=app_environment not in {"development", "local", "test"},
        samesite="lax",
        path="/",
    )


def _raise_http_error(error: StorefrontError) -> None:
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.get("/products")
def list_products(
    session: Session = Depends(get_session),
    q: str = "",
    size: list[str] = Query(default=[]),
    color_name: list[str] = Query(default=[], alias="colorName"),
    material: str = "",
    in_stock: bool | None = Query(default=None, alias="inStock"),
    min_price: int | None = Query(default=None, ge=0, alias="minPrice"),
    max_price: int | None = Query(default=None, ge=0, alias="maxPrice"),
    sort: Literal["price-asc", "price-desc"] | None = None,
    featured: bool | None = None,
    campaign: bool | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=8, ge=1, le=24),
) -> dict[str, Any]:
    try:
        query = ProductQuery(
            q=q,
            size=size,
            color_name=color_name,
            material=material,
            in_stock=in_stock,
            min_price=min_price,
            max_price=max_price,
            sort=sort,
            featured=featured,
            campaign=campaign,
            offset=offset,
            limit=limit,
        )
        return StorefrontService.list_products(session, query)
    except StorefrontError as error:
        _raise_http_error(error)


@router.get("/products/{slug}")
def get_product(
    slug: str,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    try:
        return StorefrontService.get_product(session, slug)
    except StorefrontError as error:
        _raise_http_error(error)


@router.get("/cart")
def get_cart(
    response: Response,
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    token, cart = StorefrontService.get_cart(session, h4_cart)
    _set_cart_cookie(response, token)
    return cart


@router.post("/cart/items")
def add_cart_item(
    item: CartItemInput,
    response: Response,
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    try:
        token, cart = StorefrontService.add_cart_item(session, h4_cart, item)
    except StorefrontError as error:
        _raise_http_error(error)
    _set_cart_cookie(response, token)
    return cart


@router.patch("/cart/items/{item_key}")
def update_cart_item(
    item_key: str,
    item: QuantityInput,
    response: Response,
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    try:
        token, cart = StorefrontService.update_cart_item(session, h4_cart, item_key, item)
    except StorefrontError as error:
        _raise_http_error(error)
    _set_cart_cookie(response, token)
    return cart


@router.delete("/cart/items/{item_key}")
def remove_cart_item(
    item_key: str,
    response: Response,
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    try:
        token, cart = StorefrontService.remove_cart_item(session, h4_cart, item_key)
    except StorefrontError as error:
        _raise_http_error(error)
    _set_cart_cookie(response, token)
    return cart


@router.post("/checkout")
def checkout(
    item: CheckoutInput,
    response: Response,
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
    idempotency_key: str | None = Header(
        default=None,
        alias="Idempotency-Key",
        min_length=16,
        max_length=100,
    ),
) -> dict[str, Any]:
    try:
        token, order = StorefrontService.checkout(
            session,
            h4_cart,
            item,
            idempotency_key or uuid.uuid4().hex,
        )
    except StorefrontError as error:
        _raise_http_error(error)
    _set_cart_cookie(response, token)
    return order


@router.get("/orders/{order_id}")
def get_order(
    order_id: str,
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> dict[str, Any]:
    try:
        return StorefrontService.get_order(session, h4_cart, order_id)
    except StorefrontError as error:
        _raise_http_error(error)


@router.get("/orders")
def list_orders(
    session: Session = Depends(get_session),
    h4_cart: str | None = Cookie(default=None, alias=CART_COOKIE),
) -> list[dict[str, Any]]:
    return StorefrontService.get_orders(session, h4_cart)
