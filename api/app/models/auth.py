from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class BaseAuthModel(BaseModel):
    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


class RegisterRequest(BaseAuthModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, alias="fullName", max_length=150)
    phone: str | None = Field(default=None, max_length=30)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not EMAIL_REGEX.match(cleaned):
            raise ValueError("Invalid email format")
        return cleaned


class LoginRequest(BaseAuthModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not EMAIL_REGEX.match(cleaned):
            raise ValueError("Invalid email format")
        return cleaned


class UserResponse(BaseAuthModel):
    id: int
    account_type: str = Field(alias="accountType")
    role: str
    email: str | None = None
    full_name: str | None = Field(default=None, alias="fullName")
    phone: str | None = None
    created_at: datetime | None = Field(default=None, alias="createdAt")


# TODO explain
class CartSummaryItem(BaseAuthModel):
    variant_id: int = Field(alias="variantId")
    product_name: str = Field(alias="productName")
    size: str
    color_name: str = Field(alias="colorName")
    quantity: int
    price: Decimal


# TODO explain
class CartSummary(BaseAuthModel):
    id: int
    user_id: int = Field(alias="userId")
    total_items: int = Field(alias="totalItems")
    items: list[CartSummaryItem] = Field(default_factory=list)


# TODO explain
class OrderSummaryItem(BaseAuthModel):
    variant_id: int = Field(alias="variantId")
    product_name: str = Field(alias="productName")
    sku: str
    size: str
    color_name: str = Field(alias="colorName")
    quantity: int
    unit_price: Decimal = Field(alias="unitPrice")
    subtotal: Decimal


# TODO explain
class OrderSummary(BaseAuthModel):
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


class AuthResponse(BaseAuthModel):
    user: UserResponse
    cart: CartSummary | None = None
    message: str = "Success"


class UserProfileResponse(BaseAuthModel):
    user: UserResponse
    cart: CartSummary | None = None
    orders: list[OrderSummary] = Field(default_factory=list)


class MessageResponse(BaseAuthModel):
    message: str
    detail: str | None = None
