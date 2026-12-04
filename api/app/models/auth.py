"""Pydantic request/response schemas for authentication and user profiles.

Defines validated payloads for registration, login and user/profile responses,
including email normalization, camelCase aliases and composition with cart and
order summary models.
"""

from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..models.cart import CartSummary
from ..models.order import OrderSummary

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class BaseAuthModel(BaseModel):
    """Base auth schema accepting field names and aliases and rejecting extras."""

    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid",
    )


class RegisterRequest(BaseAuthModel):
    """Payload for creating a registered account.

    Fields:
        email: Login email, trimmed/lowercased and format-validated.
        password: New password, 8-128 characters.
        full_name: Optional display name (``fullName`` alias).
        phone: Optional contact phone.
    """

    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, alias="fullName", max_length=150)
    phone: str | None = Field(default=None, max_length=30)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        """Normalize and validate an email address.

        Args:
            v: Raw email input.

        Returns:
            str: Trimmed, lowercased email.

        Raises:
            ValueError: If the value does not match the email pattern.
        """
        cleaned = v.strip().lower()
        if not EMAIL_REGEX.match(cleaned):
            raise ValueError("Invalid email format")
        return cleaned


class LoginRequest(BaseAuthModel):
    """Payload for authenticating an existing account.

    Fields:
        email: Login email, trimmed/lowercased and format-validated.
        password: Existing password, 1-128 characters.
    """

    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        """Normalize and validate an email address.

        Args:
            v: Raw email input.

        Returns:
            str: Trimmed, lowercased email.

        Raises:
            ValueError: If the value does not match the email pattern.
        """
        cleaned = v.strip().lower()
        if not EMAIL_REGEX.match(cleaned):
            raise ValueError("Invalid email format")
        return cleaned


class UserResponse(BaseAuthModel):
    """Public user representation returned to clients.

    Fields:
        id: User primary key.
        account_type: ``guest`` or ``registered`` (``accountType`` alias).
        role: Authorization role.
        email / full_name / phone: Optional profile fields.
        created_at: Account creation timestamp (``createdAt`` alias).
    """

    id: int
    account_type: str = Field(alias="accountType")
    role: str
    email: str | None = None
    full_name: str | None = Field(default=None, alias="fullName")
    phone: str | None = None
    created_at: datetime | None = Field(default=None, alias="createdAt")


class AuthResponse(BaseAuthModel):
    """Result of a successful login or registration.

    Fields:
        user: The authenticated user.
        cart: Optional cart summary for the user.
        message: Human-readable status message.
    """

    user: UserResponse
    cart: CartSummary | None = None
    message: str = "Success"


class UserProfileResponse(BaseAuthModel):
    """Profile payload combining user, cart and order history.

    Fields:
        user: The authenticated user.
        cart: Optional current cart summary.
        orders: Recent order summaries, newest first.
    """

    user: UserResponse
    cart: CartSummary | None = None
    orders: list[OrderSummary] = Field(default_factory=list)


class MessageResponse(BaseAuthModel):
    """Generic message payload for auth operations.

    Fields:
        message: Primary human-readable message.
        detail: Optional additional context.
    """

    message: str
    detail: str | None = None
