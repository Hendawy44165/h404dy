"""Pydantic schemas for checkout input and order summaries.

Defines delivery details with phone validation, the checkout request, and the
order representations returned by the storefront and profile endpoints.
"""

from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class BaseOrderModel(BaseModel):
    """Base order schema accepting field names and aliases and rejecting extras."""

    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


class DeliveryDetails(BaseOrderModel):
    """Shipping details captured during checkout.

    Fields:
        full_name: Recipient name, at least 2 characters (``fullName`` alias).
        phone: Contact phone with at least 7 digits.
        governorate: Shipping governorate/city.
        address: Street address, at least 5 characters.
        notes: Optional delivery notes.
    """

    full_name: str = Field(alias="fullName", min_length=2)
    phone: str = Field(min_length=7)
    governorate: str = Field(min_length=2)
    address: str = Field(min_length=5)
    notes: str = ""

    @field_validator("phone")
    @classmethod
    def phone_digits(cls, value: str) -> str:
        """Ensure the phone value contains at least seven digits.

        Args:
            value: Raw phone input.

        Returns:
            str: The original value, unmodified.

        Raises:
            ValueError: If fewer than seven digit characters are present.
        """
        digits = "".join(character for character in value if character.isdigit())
        if len(digits) < 7:
            raise ValueError("رقم الهاتف غير صالح")
        return value


class CheckoutInput(BaseOrderModel):
    """Checkout request payload.

    Fields:
        delivery: Shipping details.
        payment_method: ``cod`` or ``paymob`` (``paymentMethod`` alias).
    """

    delivery: DeliveryDetails
    payment_method: Literal["cod", "paymob"] = Field(alias="paymentMethod")


class OrderSummaryItem(BaseOrderModel):
    """A single line item in an order summary.

    Fields:
        variant_id: Product variant key (``variantId`` alias).
        product_name: Display product name (``productName`` alias).
        sku: Variant stock-keeping unit.
        size / color_name: Selected variant attributes.
        quantity: Purchased units.
        unit_price: Per-unit price (``unitPrice`` alias).
        subtotal: Line total.
    """

    variant_id: int = Field(alias="variantId")
    product_name: str = Field(alias="productName")
    sku: str
    size: str
    color_name: str = Field(alias="colorName")
    quantity: int
    unit_price: Decimal = Field(alias="unitPrice")
    subtotal: Decimal


class OrderSummary(BaseOrderModel):
    """Compact order representation for lists and profile history.

    Fields include identity (``id``, ``order_number``), status and payment
    method, total, customer/shipping details, creation time and line items.
    """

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
