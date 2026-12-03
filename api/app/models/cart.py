from __future__ import annotations

from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BaseCartModel(BaseModel):
    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


class CartItemInput(BaseCartModel):
    product_id: str = Field(alias="productId")
    color_name: str = Field(alias="colorName")
    size: str
    quantity: int = Field(ge=1, le=20)


class QuantityInput(BaseCartModel):
    quantity: int = Field(ge=1, le=20)


class CartSummaryItem(BaseCartModel):
    variant_id: int = Field(alias="variantId")
    product_name: str = Field(alias="productName")
    size: str
    color_name: str = Field(alias="colorName")
    quantity: int
    price: Decimal


# TODO explain
class CartSummary(BaseCartModel):
    id: int
    user_id: int = Field(alias="userId")
    total_items: int = Field(alias="totalItems")
    items: list[CartSummaryItem] = Field(default_factory=list)
