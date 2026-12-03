from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database.entities import User
from ..models.cart import CartItemInput, QuantityInput
from ..services.cart import CartService
from ..services.commerce_errors import CommerceError
from .dependencies import get_current_user, get_db, verify_csrf

router = APIRouter()


def _raise_http_error(error: CommerceError) -> None:
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.get("/cart")
def get_cart(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    return CartService.get_cart(db, current_user.id)


@router.post("/cart/items", dependencies=[Depends(verify_csrf)])
def add_cart_item(
    item: CartItemInput,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    try:
        return CartService.add_cart_item(db, current_user.id, item)
    except CommerceError as error:
        _raise_http_error(error)


@router.patch("/cart/items/{item_key}", dependencies=[Depends(verify_csrf)])
def update_cart_item(
    item_key: str,
    item: QuantityInput,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    try:
        return CartService.update_cart_item(db, current_user.id, item_key, item)
    except CommerceError as error:
        _raise_http_error(error)


@router.delete("/cart/items/{item_key}", dependencies=[Depends(verify_csrf)])
def remove_cart_item(
    item_key: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    try:
        return CartService.remove_cart_item(db, current_user.id, item_key)
    except CommerceError as error:
        _raise_http_error(error)
