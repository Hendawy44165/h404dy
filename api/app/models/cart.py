"""Pydantic schemas for shopping-cart inputs and summaries.

Defines validated cart mutations (adding items, changing quantity) and the
serialized cart shape returned to the storefront, using camelCase aliases.
"""

from __future__ import annotations

from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BaseCartModel(BaseModel):
    """Base cart schema accepting field names and aliases and rejecting extras."""

    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


class CartItemInput(BaseCartModel):
    """Payload for adding a variant to the cart.

    Fields:
        product_id: Catalog product key (``productId`` alias).
        color_name: Selected color name (``colorName`` alias).
        size: Selected size label.
        quantity: Units to add, 1-20.
    """

    product_id: str = Field(alias="productId")
    color_name: str = Field(alias="colorName")
    size: str
    quantity: int = Field(ge=1, le=20)


class QuantityInput(BaseCartModel):
    """Payload for updating a cart item's quantity.

    Fields:
        quantity: New unit count, 1-20.
    """

    quantity: int = Field(ge=1, le=20)


class CartSummaryItem(BaseCartModel):
    """A single serialized cart line.

    Fields:
        variant_id: Product variant key (``variantId`` alias).
        product_name: Display product name (``productName`` alias).
        size / color_name: Selected variant attributes.
        quantity: Unit count.
        price: Per-unit price.
    """

    variant_id: int = Field(alias="variantId")
    product_name: str = Field(alias="productName")
    size: str
    color_name: str = Field(alias="colorName")
    quantity: int
    price: Decimal


# TODO explain
class CartSummary(BaseCartModel):
    """Serialized cart returned by cart and auth endpoints.

    Fields:
        id: Cart primary key.
        user_id: Owning user (``userId`` alias).
        total_items: Sum of line quantities (``totalItems`` alias).
        items: Serialized cart lines.
    """

    id: int
    user_id: int = Field(alias="userId")
    total_items: int = Field(alias="totalItems")
    items: list[CartSummaryItem] = Field(default_factory=list)
