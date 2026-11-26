from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from api.app.models.cart import CartSummary
from api.app.models.order import OrderSummary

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
