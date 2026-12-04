"""Order HTTP endpoints.

Exposes checkout and order retrieval. Checkout requires a registered account
and CSRF validation; listing and fetching orders require authentication.
Domain errors are translated into HTTP responses using the error's status
code.
"""

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ..database.entities import User
from ..models.order import CheckoutInput
from ..services.commerce_errors import CommerceError
from ..services.orders import OrderService
from .dependencies import get_current_user, get_db, require_authenticated, verify_csrf

router = APIRouter()


def _raise_http_error(error: CommerceError) -> None:
    """Translate a domain commerce error into an HTTP exception.

    Args:
        error: The commerce error to convert.

    Raises:
        HTTPException: Always, using the error's ``status_code`` and message.
    """
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.post("/checkout", dependencies=[Depends(verify_csrf)])
def checkout(
    item: CheckoutInput,
    current_user: Annotated[User, Depends(require_authenticated)],
    db: Annotated[Session, Depends(get_db)],
    idempotency_key: str | None = Header(
        default=None,
        alias="Idempotency-Key",
        min_length=16,
        max_length=100,
    ),
) -> dict[str, Any]:
    """Place an order from the authenticated user's cart.

    HTTP: ``POST /checkout``. Requires a registered (non-guest) account and a
    valid CSRF token. Supports idempotent retries via the optional
    ``Idempotency-Key`` header; when omitted, a random key is generated.

    Args:
        item: Validated checkout details (delivery info and payment method).
        current_user: The authenticated registered user.
        db: The request-scoped database session.
        idempotency_key: Optional client-supplied key (16-100 characters) used
            to return an existing order instead of creating a duplicate.

    Returns:
        The created (or previously created) order payload.

    Raises:
        HTTPException: 400 if the cart is empty; 404 if a referenced item is
            missing; 409 if stock is insufficient; 503 if the payment method is
            unavailable; 401 if the account is a guest.
    """
    try:
        return OrderService.checkout(
            db,
            current_user.id,
            item,
            idempotency_key or uuid.uuid4().hex,
        )
    except CommerceError as error:
        _raise_http_error(error)


@router.get("/orders")
def list_orders(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[dict[str, Any]]:
    """List the authenticated user's orders, newest first.

    HTTP: ``GET /orders``. Requires authentication.

    Args:
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        A list of serialized order payloads.
    """
    return OrderService.get_orders(db, current_user.id)


@router.get("/orders/{order_id}")
def get_order(
    order_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """Return one of the authenticated user's orders by order number.

    HTTP: ``GET /orders/{order_id}``. Requires authentication. The identifier
    is normalized to uppercase before lookup.

    Args:
        order_id: The order number.
        current_user: The authenticated user.
        db: The request-scoped database session.

    Returns:
        The serialized order payload.

    Raises:
        HTTPException: 404 if the order does not exist for this user.
    """
    try:
        return OrderService.get_order(db, current_user.id, order_id)
    except CommerceError as error:
        _raise_http_error(error)
