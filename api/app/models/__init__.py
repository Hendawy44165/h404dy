"""Convenience re-exports of the SQLAlchemy ORM entities.

This package makes ``app.models`` a stable import surface for the database
models defined in :mod:`app.database.entities`. It re-exports the declarative
base and every entity, and ``__all__`` lists the public names exposed to
routers and services. No additional behavior lives here.
"""

from ..database.entities import (
    Base,
    Cart,
    CartItem,
    Category,
    Color,
    Inventory,
    Order,
    OrderItem,
    Payment,
    PaymentEvent,
    Product,
    ProductImage,
    ProductVariant,
    User,
    UserSession,
)

__all__ = [
    "Base",
    "Cart",
    "CartItem",
    "Category",
    "Color",
    "Inventory",
    "Order",
    "OrderItem",
    "Payment",
    "PaymentEvent",
    "Product",
    "ProductImage",
    "ProductVariant",
    "User",
    "UserSession",
]
