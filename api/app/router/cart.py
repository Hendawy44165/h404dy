"""Cart HTTP endpoints.

Exposes reading the current user's cart and adding, updating, or removing
cart lines. All handlers require authentication; state-changing requests also
require CSRF validation. Domain errors are converted to HTTP responses with
the status code carried by the error.
"""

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
    """Translate a domain commerce error into an HTTP exception.

    Args:
        error: The commerce error to convert.

    Raises:
        HTTPException: Always, using the error's ``status_code`` and message.
    """
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.get("/cart")
def get_cart(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """Return the authenticated user's cart.

    HTTP: ``GET /cart``. Requires authentication. The cart is created on first
    access if one does not exist.

    Args:
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        A cart payload with serialized items, total item count and subtotal.
    """
    return CartService.get_cart(db, current_user.id)


@router.post("/cart/items", dependencies=[Depends(verify_csrf)])
def add_cart_item(
    item: CartItemInput,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """Add a variant to the cart or increase its quantity.

    HTTP: ``POST /cart/items``. Requires authentication and a valid CSRF
    token. Quantities are merged with any existing line for the same variant.

    Args:
        item: The product, color, size and quantity to add.
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        The updated cart payload.

    Raises:
        HTTPException: 404 if the variant does not exist; 409 if stock is
            insufficient or the per-line limit is exceeded.
    """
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
    """Set the quantity of an existing cart line.

    HTTP: ``PATCH /cart/items/{item_key}``. Requires authentication and a valid
    CSRF token.

    Args:
        item_key: The cart line identifier.
        item: The new quantity.
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        The updated cart payload.

    Raises:
        HTTPException: 404 if the line does not exist; 409 if the requested
            quantity exceeds available stock.
    """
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
    """Remove a line from the cart.

    HTTP: ``DELETE /cart/items/{item_key}``. Requires authentication and a
    valid CSRF token.

    Args:
        item_key: The cart line identifier.
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        The updated cart payload.

    Raises:
        HTTPException: 404 if the line does not exist.
    """
    try:
        return CartService.remove_cart_item(db, current_user.id, item_key)
    except CommerceError as error:
        _raise_http_error(error)
