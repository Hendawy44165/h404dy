from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class BaseOrderModel(BaseModel):
    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


class OrderSummaryItem(BaseOrderModel):
    variant_id: int = Field(alias="variantId")
    product_name: str = Field(alias="productName")
    sku: str
    size: str
    color_name: str = Field(alias="colorName")
    quantity: int
    unit_price: Decimal = Field(alias="unitPrice")
    subtotal: Decimal


class OrderSummary(BaseOrderModel):
    id: int
    order_number: str = Field(alias="orderNumber")
    status: str
    payment_method: str = Field(alias="paymentMethod")
    total_amount: Decimal = Field(alias="totalAmount")
    customer_name: str = Field(alias="customerName")
    customer_phone: str = Field(alias="customerPhone")
    shipping_address: str = Field(alias="shippingAddress")
    shipping_city: str = Field(alias="shippingCity")
    created_at: datetime = Field(alias="createdAt")
    items: list[OrderSummaryItem] = Field(default_factory=list)
