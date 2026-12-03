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
    return OrderService.get_orders(db, current_user.id)


@router.get("/orders/{order_id}")
def get_order(
    order_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    try:
        return OrderService.get_order(db, current_user.id, order_id)
    except CommerceError as error:
        _raise_http_error(error)
