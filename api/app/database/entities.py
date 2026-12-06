"""SQLAlchemy ORM entities for the H404DY commerce schema.

Defines the declarative base, shared timestamp mixin and every persisted model:
users/sessions, catalog (categories, colors, products, images, variants and
inventory), carts, orders and payments. Relationships, constraints and indexes
declared here are the source of truth for ``Base.metadata.create_all``.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

IDENTIFIER = BigInteger().with_variant(Integer, "sqlite")


class Base(DeclarativeBase):
    """Declarative base class for all ORM models.

    SQLAlchemy collects every subclass's table and relationship metadata on
    ``Base.metadata``, which is used to create the database schema.
    """


class TimestampMixin:
    """Adds server-managed ``created_at`` and ``updated_at`` columns.

    The columns default to the database ``now()`` function on insert and refresh
    ``updated_at`` automatically on update.
    """

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )


class User(TimestampMixin, Base):
    """A customer or admin account, including passwordless guest users.

    Key fields:
        account_type: ``guest`` or ``registered``.
        email: Unique optional login email.
        password_hash: Hashed password for registered accounts.
        role: Authorization role such as ``customer`` or ``admin``.
    """

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    account_type: Mapped[str] = mapped_column(String(20), default="guest", nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    full_name: Mapped[str | None] = mapped_column(String(150))
    phone: Mapped[str | None] = mapped_column(String(30))
    role: Mapped[str] = mapped_column(String(20), default="customer", nullable=False)


class UserSession(Base):
    """A server-side login session identified by a hashed opaque token.

    Key fields:
        user_id: Owning user, deleted with the user via ``ON DELETE CASCADE``.
        session_token_hash: Unique hash of the token; raw tokens are never stored.
        expires_at / revoked_at: Expiry and explicit revocation timestamps.
    """

    __tablename__ = "sessions"
    __table_args__ = (
        Index("ix_sessions_user_id", "user_id"),
        Index("ix_sessions_expires_at", "expires_at"),
    )

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    session_token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Category(Base):
    """A product category with a unique display name and URL slug.

    Key fields:
        name / slug: Unique English name and slug used for category routing.
        products: Back-reference to products in this category.
    """

    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    products: Mapped[list[Product]] = relationship(back_populates="category")


class Color(Base):
    """A reusable color option with English/Arabic names and display styling.

    Key fields:
        name / name_ar: Unique English name and localized Arabic name.
        hex_code: Optional CSS hex color (for example ``#1a1a1a``).
        background: Optional CSS background used by the storefront swatch.
    """

    __tablename__ = "colors"

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name_ar: Mapped[str] = mapped_column(String(100), nullable=False)
    hex_code: Mapped[str | None] = mapped_column(String(7))
    background: Mapped[str | None] = mapped_column(String(120))


class Product(TimestampMixin, Base):
    """A catalog product with localized copy and storefront presentation data.

    Key fields:
        catalog_key: Stable external id used by the frontend and seed file.
        category: Owning category relationship.
        slug / names: Unique URL slug plus English and Arabic names.
        tags / gallery / details: JSON presentation metadata.
        featured / campaign / badge: Merchandising flags and label.
        variants / images: Child collections deleted with the product.
    """

    __tablename__ = "products"

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    catalog_key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    name_en: Mapped[str] = mapped_column(String(200), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(220), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    fabric: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    campaign: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    badge: Mapped[str | None] = mapped_column(String(100))
    image_alt: Mapped[str] = mapped_column(Text, nullable=False)
    gallery: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    fit_profile: Mapped[str | None] = mapped_column(String(30))
    recommended_size: Mapped[str | None] = mapped_column(String(30))
    measurement_guide: Mapped[dict | None] = mapped_column(JSON)
    details: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)

    category: Mapped[Category] = relationship(back_populates="products")
    images: Mapped[list[ProductImage]] = relationship(back_populates="product", cascade="all, delete-orphan")
    variants: Mapped[list[ProductVariant]] = relationship(back_populates="product", cascade="all, delete-orphan")


class ProductImage(Base):
    """An ordered product image, optionally tied to a specific color.

    Key fields:
        product_id: Owning product, cascaded on delete.
        color_id: Optional color this image illustrates.
        image_url / sort_order: Image location and gallery position.
    """

    __tablename__ = "product_images"

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    color_id: Mapped[int | None] = mapped_column(ForeignKey("colors.id"))
    image_url: Mapped[str] = mapped_column(Text, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    product: Mapped[Product] = relationship(back_populates="images")
    color: Mapped[Color | None] = relationship()


class ProductVariant(Base):
    """A purchasable product combination of color, size and pricing.

    Key fields:
        product_id: Owning product, cascaded on delete.
        sku: Unique stock-keeping unit.
        size / color: Variant dimensions; product+size+color is unique.
        price / original_price: Current and compare-at prices (non-negative and
            original price must be at least the price).
        inventory: One-to-one stock row, deleted with the variant.
    """

    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("product_id", "size", "color_id", name="uq_product_variant_product_size_color"),
        CheckConstraint("price >= 0", name="ck_product_variant_price_nonnegative"),
        CheckConstraint("original_price >= price", name="ck_product_variant_original_price_gte_price"),
    )

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    sku: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    size: Mapped[str] = mapped_column(String(30), nullable=False)
    color_id: Mapped[int] = mapped_column(ForeignKey("colors.id"), nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    original_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    product: Mapped[Product] = relationship(back_populates="variants")
    color: Mapped[Color] = relationship()
    inventory: Mapped[Inventory] = relationship(back_populates="variant", uselist=False, cascade="all, delete-orphan")


class Inventory(Base):
    """Current on-hand stock for a single product variant.

    Key fields:
        variant_id: Primary key and foreign key to the variant (one row each).
        quantity_on_hand: Non-negative units available.
        updated_at: Refreshed whenever the stock row changes.
    """

    __tablename__ = "inventory"
    __table_args__ = (CheckConstraint("quantity_on_hand >= 0", name="ck_inventory_quantity_nonnegative"),)

    variant_id: Mapped[int] = mapped_column(ForeignKey("product_variants.id", ondelete="CASCADE"), primary_key=True)
    quantity_on_hand: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
    variant: Mapped[ProductVariant] = relationship(back_populates="inventory")


class Cart(TimestampMixin, Base):
    """A user's shopping cart, one per user.

    Key fields:
        user_id: Unique owning user; a user may have at most one cart.
        items: Cart line items, cascaded on delete.
    """

    __tablename__ = "carts"
    __table_args__ = (UniqueConstraint("user_id", name="uq_carts_user_id"),)

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    items: Mapped[list[CartItem]] = relationship(back_populates="cart", cascade="all, delete-orphan")


class CartItem(Base):
    """A quantity of one product variant inside a cart.

    Key fields:
        cart_id / variant_id: Owned by a cart and referencing a variant; the
            pair is unique so a variant appears once per cart.
        quantity: Positive unit count.
    """

    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "variant_id", name="uq_cart_item_cart_variant"),
        CheckConstraint("quantity > 0", name="ck_cart_item_quantity_positive"),
    )

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    cart_id: Mapped[int] = mapped_column(ForeignKey("carts.id", ondelete="CASCADE"), nullable=False)
    variant_id: Mapped[int] = mapped_column(ForeignKey("product_variants.id"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    cart: Mapped[Cart] = relationship(back_populates="items")
    variant: Mapped[ProductVariant] = relationship()


class Order(TimestampMixin, Base):
    """A placed customer order with shipping, pricing and status fields.

    Key fields:
        user_id: Owning user.
        order_number: Unique public identifier.
        idempotency_key: Unique key preventing duplicate checkout submissions.
        payment_method / payment_status: Selected provider and payment state.
        Shipping fields and subtotal/shipping_fee/total amounts.
        items / payments: Child collections cascaded on delete.
    """

    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    order_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(30), nullable=False)
    customer_name: Mapped[str] = mapped_column(String(150), nullable=False)
    customer_email: Mapped[str | None] = mapped_column(String(255))
    customer_phone: Mapped[str] = mapped_column(String(30), nullable=False)
    shipping_address: Mapped[str] = mapped_column(Text, nullable=False)
    shipping_city: Mapped[str] = mapped_column(String(100), nullable=False)
    shipping_country: Mapped[str] = mapped_column(String(100), default="Egypt", nullable=False)
    shipping_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    shipping_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0, nullable=False)
    total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    payment_status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)

    items: Mapped[list[OrderItem]] = relationship(back_populates="order", cascade="all, delete-orphan")
    payments: Mapped[list[Payment]] = relationship(back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    """An immutable snapshot of one line item in a placed order.

    Key fields:
        order_id: Owning order, cascaded on delete.
        product_id / variant_id: References to the purchased catalog entries.
        product_name / product_name_ar / product_slug / product_image: Copied
            display data so later catalog edits do not change past orders.
        quantity / unit_price: Positive quantity and non-negative unit price.
    """

    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_order_item_quantity_positive"),
        CheckConstraint("unit_price >= 0", name="ck_order_item_price_nonnegative"),
    )

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), nullable=False)
    variant_id: Mapped[int] = mapped_column(ForeignKey("product_variants.id"), nullable=False)
    product_name: Mapped[str] = mapped_column(String(200), nullable=False)
    product_name_ar: Mapped[str] = mapped_column(String(200), nullable=False)
    product_slug: Mapped[str] = mapped_column(String(220), nullable=False)
    product_image: Mapped[str] = mapped_column(Text, nullable=False)
    image_alt: Mapped[str] = mapped_column(Text, nullable=False)
    sku: Mapped[str] = mapped_column(String(100), nullable=False)
    size: Mapped[str] = mapped_column(String(30), nullable=False)
    color_id: Mapped[int] = mapped_column(ForeignKey("colors.id"), nullable=False)
    fabric: Mapped[str | None] = mapped_column(Text)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    order: Mapped[Order] = relationship(back_populates="items")
    variant: Mapped[ProductVariant] = relationship()
    color: Mapped[Color] = relationship()


class Payment(TimestampMixin, Base):
    """A payment attempt for an order through a specific provider.

    Key fields:
        order_id: Owning order, cascaded on delete.
        provider / provider_transaction_id: Gateway identity; the pair is unique.
        idempotency_key: Unique key preventing duplicate charges.
        amount / status: Non-negative amount and payment state.
        events: Provider webhook events, cascaded on delete.
    """

    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("provider", "provider_transaction_id", name="uq_payment_provider_transaction"),
        CheckConstraint("amount >= 0", name="ck_payment_amount_nonnegative"),
    )

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    provider_transaction_id: Mapped[str | None] = mapped_column(String(255))
    idempotency_key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    order: Mapped[Order] = relationship(back_populates="payments")
    events: Mapped[list[PaymentEvent]] = relationship(back_populates="payment", cascade="all, delete-orphan")


class PaymentEvent(Base):
    """A webhook event received from a payment provider.

    Key fields:
        payment_id: Owning payment, cascaded on delete.
        provider_event_id: Unique idempotency key for the provider event.
        event_type: Provider event name.
        processed_at: When the application processed the event, if at all.
    """

    __tablename__ = "payment_events"
    __table_args__ = (UniqueConstraint("provider_event_id", name="uq_payment_event_provider_event_id"),)

    id: Mapped[int] = mapped_column(IDENTIFIER, primary_key=True, autoincrement=True)
    payment_id: Mapped[int] = mapped_column(ForeignKey("payments.id", ondelete="CASCADE"), nullable=False)
    provider_event_id: Mapped[str] = mapped_column(String(255), nullable=False)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    payment: Mapped[Payment] = relationship(back_populates="events")
