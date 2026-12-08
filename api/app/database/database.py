"""Database engine, session management and catalog/cart/order data access.

Defines the cached SQLAlchemy engine/session factory, schema initialization and
readiness probes, product serialization for the storefront API, and the
:class:`H404dyDB` gateway used by routers to query and mutate catalog, cart,
session and order records.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from functools import lru_cache
from typing import Any, Generator

from sqlalchemy import Engine, Text, cast, create_engine, func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload, sessionmaker

from ..config import get_database_url
from .entities import (
    Base,
    Cart,
    CartItem,
    Category,
    Color,
    Inventory,
    Order,
    OrderItem,
    Product,
    ProductImage,
    ProductVariant,
    User,
    UserSession,
)

logger = logging.getLogger(__name__)


class DatabaseConfigurationError(RuntimeError):
    """Raised when database settings are missing or invalid.

    Wraps configuration failures (such as a missing ``DATABASE_URL``) so API
    layers can map them to an unavailable-database response.
    """


def _normalize_database_url(url: str) -> str:
    """Normalize common PostgreSQL URL schemes for the psycopg driver.

    Args:
        url: The raw database URL from configuration.

    Returns:
        str: A URL using the ``postgresql+psycopg://`` scheme for ``postgres://``
        and ``postgresql://`` inputs; other URLs are returned unchanged.
    """
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    """Return the process-wide SQLAlchemy engine.

    Builds and caches an engine from the configured database URL, enabling
    connection pre-ping and SQLAlchemy 2.0 style behavior.

    Returns:
        Engine: The cached engine instance.

    Raises:
        DatabaseConfigurationError: If the database URL is missing or invalid.
    """
    try:
        database_url = get_database_url()
    except RuntimeError as error:
        raise DatabaseConfigurationError(str(error)) from error
    return create_engine(
        _normalize_database_url(database_url),
        pool_pre_ping=True,
        future=True,
    )


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    """Return the cached SQLAlchemy session factory bound to the engine.

    Sessions created by the factory do not expire objects on commit, which
    keeps ORM entities usable after transactions complete.

    Returns:
        sessionmaker[Session]: Factory for new :class:`Session` instances.
    """
    return sessionmaker(bind=get_engine(), expire_on_commit=False)


def get_session() -> Generator[Session, None, None]:
    """Yield a database session for use as a dependency.

    Yields:
        Session: A session that is closed automatically when the generator
        exits.
    """
    with get_session_factory()() as session:
        yield session


def initialize_schema() -> None:
    """Create all mapped tables that do not yet exist.

    Delegates to ``Base.metadata.create_all`` using the configured engine.

    Returns:
        None: The schema is created as a side effect.
    """
    Base.metadata.create_all(get_engine())


def database_is_ready() -> bool:
    """Check whether the database accepts a trivial query.

    Returns:
        bool: ``True`` if ``SELECT 1`` succeeds, otherwise ``False`` after
        logging the failure type.
    """
    try:
        with get_session_factory()() as session:
            session.execute(select(1))
    except (DatabaseConfigurationError, SQLAlchemyError) as error:
        logger.error("Database readiness check failed (%s)", type(error).__name__)
        return False
    return True


def _product_options():
    """Return the eager-loading options used to serialize products.

    Returns:
        tuple: ``selectinload`` options for the product's category, images and
        image colors, and variants with their colors and inventory.
    """
    return (
        selectinload(Product.category),
        selectinload(Product.images).selectinload(ProductImage.color),
        selectinload(Product.variants).selectinload(ProductVariant.color),
        selectinload(Product.variants).selectinload(ProductVariant.inventory),
    )


def product_payload(product: Product) -> dict[str, Any]:
    """Serialize a product entity into the storefront API shape.

    Aggregates active variants into color/size/inventory maps and derives the
    primary price, gallery and stock flag used by the frontend.

    Args:
        product: A loaded product with variants, colors, inventory and images.

    Returns:
        dict[str, Any]: Camel-cased product fields ready for JSON responses.
    """
    image_rows = sorted(product.images, key=lambda image: image.sort_order)
    gallery = [image.image_url for image in image_rows] or list(product.gallery or [])
    image_by_color = {
        image.color.name: image.image_url
        for image in image_rows
        if image.color is not None
    }
    primary_image = gallery[0] if gallery else ""

    variants = sorted(
        (variant for variant in product.variants if variant.is_active),
        key=lambda variant: variant.sort_order,
    )
    colors: dict[str, dict[str, Any]] = {}
    sizes: list[str] = []
    inventory_by_color: dict[str, dict[str, int]] = {}
    for variant in variants:
        color = variant.color
        colors.setdefault(
            color.name,
            {
                "name": color.name,
                "nameAr": color.name_ar,
                "hex": color.hex_code or "#777777",
                "bg": color.background or "",
                "image": image_by_color.get(color.name, primary_image),
            },
        )
        if variant.size not in sizes:
            sizes.append(variant.size)
        inventory_by_color.setdefault(color.name, {})[variant.size] = variant.inventory.quantity_on_hand if variant.inventory else 0

    details = dict(product.details or {})
    details.setdefault("fabric", product.fabric or "")
    return {
        "id": product.catalog_key,
        "slug": product.slug,
        "nameEn": product.name_en,
        "nameAr": product.name_ar,
        "descriptionAr": product.description or "",
        "price": int(variants[0].price) if variants else 0,
        "originalPrice": int(variants[0].original_price) if variants else 0,
        "colors": list(colors.values()),
        "sizes": sizes,
        "category": product.category.name,
        "tags": list(product.tags or []),
        "featured": product.featured,
        "campaign": product.campaign,
        "inStock": any(quantity > 0 for by_size in inventory_by_color.values() for quantity in by_size.values()),
        "badge": product.badge,
        "image": primary_image,
        "imageAlt": product.image_alt,
        "gallery": gallery,
        "fitProfile": product.fit_profile,
        "recommendedSize": product.recommended_size,
        "measurementGuide": product.measurement_guide,
        "inventoryByColor": inventory_by_color,
        "details": details,
    }


class H404dyDB:
    """Stateless data-access gateway for catalog, cart, auth and order queries.

    All methods are static and receive the caller's SQLAlchemy session, keeping
    transaction boundaries under the control of the service/router layer.
    """

    @staticmethod
    def fetch_categories(session: Session) -> list[dict[str, str]]:
        """List categories that have at least one active product.

        Args:
            session: Active SQLAlchemy session.

        Returns:
            list[dict[str, str]]: ``{"name", "slug"}`` records ordered by slug.
        """
        rows = session.execute(select(Category.name, Category.slug).join(Product, Product.category_id == Category.id).where(Product.is_active.is_(True)).distinct().order_by(Category.slug)).all()
        return [{"name": name, "slug": slug} for name, slug in rows]

    @staticmethod
    def category_exists(session: Session, category: str) -> bool:
        """Check whether a category slug has any active product.

        Args:
            session: Active SQLAlchemy session.
            category: Category slug to test.

        Returns:
            bool: ``True`` if at least one active product belongs to it.
        """
        return session.scalar(select(Category.id).join(Product, Product.category_id == Category.id).where(Category.slug == category, Product.is_active.is_(True)).limit(1)) is not None

    @staticmethod
    def fetch_products_by_category(
        session: Session,
        category: str,
        *,
        offset: int,
        limit: int,
    ) -> list[dict[str, Any]]:
        """Fetch active products for a category slug with pagination.

        Args:
            session: Active SQLAlchemy session.
            category: Category slug to filter by.
            offset: Number of rows to skip.
            limit: Maximum number of rows to return.

        Returns:
            list[dict[str, Any]]: Serialized product payloads ordered by id.
        """
        products = session.scalars(select(Product).join(Category, Product.category_id == Category.id).where(Category.slug == category, Product.is_active.is_(True)).options(*_product_options()).order_by(Product.id).offset(offset).limit(limit)).all()
        return [product_payload(product) for product in products]

    @staticmethod
    def fetch_catalog(
        session: Session,
        *,
        q: str = "",
        size: list[str] | None = None,
        color_names: list[str] | None = None,
        material: str = "",
        in_stock: bool | None = None,
        min_price: int | None = None,
        max_price: int | None = None,
        sort: str | None = None,
        featured: bool | None = None,
        campaign: bool | None = None,
        offset: int = 0,
        limit: int = 8,
    ) -> tuple[list[dict[str, Any]], int]:
        """Search and filter the active catalog with pagination.

        Combines free-text search, material, feature/campaign flags and
        variant-level filters (size, color, price range, stock) into one query,
        then orders by lowest variant price or id.

        Args:
            session: Active SQLAlchemy session.
            q: Free-text query across names, description, fabric, category and
                tags.
            size: Optional allowed variant sizes.
            color_names: Optional allowed color names.
            material: Optional fabric substring filter.
            in_stock: ``True`` keeps in-stock products, ``False`` keeps fully
                out-of-stock products, ``None`` disables the filter.
            min_price: Optional minimum active variant price.
            max_price: Optional maximum active variant price.
            sort: ``price-asc`` or ``price-desc``; otherwise ordered by id.
            featured: Optional featured flag filter.
            campaign: Optional campaign flag filter.
            offset: Number of rows to skip.
            limit: Maximum number of rows to return.

        Returns:
            tuple[list[dict[str, Any]], int]: Serialized products for the page
            and the total matching count.
        """
        stmt = select(Product).join(Category).where(Product.is_active.is_(True))
        query = q.strip()
        if query:
            pattern = f"%{query}%"
            stmt = stmt.where(
                or_(
                    Product.name_ar.ilike(pattern),
                    Product.name_en.ilike(pattern),
                    Product.description.ilike(pattern),
                    Product.fabric.ilike(pattern),
                    Category.name.ilike(pattern),
                    cast(Product.tags, Text).ilike(pattern),
                )
            )
        if material.strip():
            stmt = stmt.where(Product.fabric.ilike(f"%{material.strip()}%"))
        if featured is not None:
            stmt = stmt.where(Product.featured.is_(featured))
        if campaign is not None:
            stmt = stmt.where(Product.campaign.is_(campaign))
        variant_filter = select(ProductVariant.id).where(
            ProductVariant.product_id == Product.id,
            ProductVariant.is_active.is_(True),
        )
        if size:
            variant_filter = variant_filter.where(ProductVariant.size.in_(size))
        if color_names:
            variant_filter = variant_filter.join(Color).where(Color.name.in_(color_names))
        if min_price is not None:
            variant_filter = variant_filter.where(ProductVariant.price >= min_price)
        if max_price is not None:
            variant_filter = variant_filter.where(ProductVariant.price <= max_price)
        if in_stock is True:
            variant_filter = variant_filter.join(
                Inventory,
                Inventory.variant_id == ProductVariant.id,
            ).where(Inventory.quantity_on_hand > 0)
        if size or color_names or min_price is not None or max_price is not None or in_stock is True:
            stmt = stmt.where(variant_filter.exists())

        if in_stock is False:
            stock_exists = (
                select(Inventory.variant_id)
                .join(ProductVariant)
                .where(
                    ProductVariant.product_id == Product.id,
                    ProductVariant.is_active.is_(True),
                    Inventory.quantity_on_hand > 0,
                )
                .exists()
            )
            stmt = stmt.where(~stock_exists)
        count = session.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
        if sort in {"price-asc", "price-desc"}:
            lowest_price = (
                select(func.min(ProductVariant.price))
                .where(
                    ProductVariant.product_id == Product.id,
                    ProductVariant.is_active.is_(True),
                )
                .scalar_subquery()
            )
            stmt = stmt.order_by(
                lowest_price.desc() if sort == "price-desc" else lowest_price.asc(),
                Product.id.asc(),
            )
        else:
            stmt = stmt.order_by(Product.id)

        products = session.scalars(stmt.options(*_product_options()).offset(offset).limit(limit)).all()
        return [product_payload(product) for product in products], count

    @staticmethod
    def fetch_product_by_slug(session: Session, slug: str) -> dict[str, Any] | None:
        """Fetch one active product by its slug.

        Args:
            session: Active SQLAlchemy session.
            slug: Unique product slug.

        Returns:
            dict[str, Any] | None: The serialized product, or ``None`` if no
            active product matches.
        """
        product = session.scalar(select(Product).where(Product.slug == slug, Product.is_active.is_(True)).options(*_product_options()))
        return product_payload(product) if product else None

    @staticmethod
    def fetch_product_by_id(session: Session, product_id: str) -> dict[str, Any] | None:
        """Fetch one active product by its catalog key.

        Args:
            session: Active SQLAlchemy session.
            product_id: External catalog key stored on the product.

        Returns:
            dict[str, Any] | None: The serialized product, or ``None`` if no
            active product matches.
        """
        product = session.scalar(select(Product).where(Product.catalog_key == product_id, Product.is_active.is_(True)).options(*_product_options()))
        return product_payload(product) if product else None

    @staticmethod
    def load_cart(session: Session, cart_id: int) -> Cart | None:
        """Load a cart with the deep graph needed to serialize its contents.

        Args:
            session: Active SQLAlchemy session.
            cart_id: Primary key of the cart.

        Returns:
            Cart | None: The cart with items, variants, products, categories,
            images, colors and inventory eagerly loaded, or ``None``.
        """
        return session.scalar(
            select(Cart)
            .where(Cart.id == cart_id)
            .options(
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.category),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.images),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.variants).selectinload(ProductVariant.color),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.variants).selectinload(ProductVariant.inventory),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.color),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.inventory),
            )
            .execution_options(populate_existing=True)
        )

    @staticmethod
    def load_cart_for_checkout(session: Session, cart_id: int) -> Cart | None:
        """Load and row-lock a cart for checkout processing.

        Args:
            session: Active SQLAlchemy session.
            cart_id: Primary key of the cart.

        Returns:
            Cart | None: The locked cart with the subset of related data needed
            for checkout, or ``None``.
        """
        return session.scalar(
            select(Cart)
            .where(Cart.id == cart_id)
            .options(
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.images),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.category),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.color),
            )
            .with_for_update()
            .execution_options(populate_existing=True)
        )

    @staticmethod
    def find_cart_item(
        session: Session,
        cart_id: int,
        item_id: int,
        *,
        lock: bool = False,
    ) -> CartItem | None:
        """Find a cart item by cart and item id.

        Args:
            session: Active SQLAlchemy session.
            cart_id: Owning cart primary key.
            item_id: Cart item primary key.
            lock: When ``True``, apply ``SELECT ... FOR UPDATE``.

        Returns:
            CartItem | None: The matching item or ``None``.
        """
        stmt = select(CartItem).where(CartItem.cart_id == cart_id, CartItem.id == item_id)
        if lock:
            stmt = stmt.with_for_update()
        return session.scalar(stmt)

    @staticmethod
    def find_cart_item_by_variant(
        session: Session,
        cart_id: int,
        variant_id: int,
        *,
        lock: bool = False,
    ) -> CartItem | None:
        """Find a cart item by cart and product variant id.

        Args:
            session: Active SQLAlchemy session.
            cart_id: Owning cart primary key.
            variant_id: Product variant primary key.
            lock: When ``True``, apply ``SELECT ... FOR UPDATE``.

        Returns:
            CartItem | None: The matching item or ``None``.
        """
        stmt = select(CartItem).where(
            CartItem.cart_id == cart_id,
            CartItem.variant_id == variant_id,
        )
        if lock:
            stmt = stmt.with_for_update()
        return session.scalar(stmt)

    @staticmethod
    def find_variant_by_id(
        session: Session,
        variant_id: int,
        *,
        lock: bool = False,
        include_product_images: bool = False,
    ) -> ProductVariant | None:
        """Load a product variant with its product, color and inventory.

        Args:
            session: Active SQLAlchemy session.
            variant_id: Product variant primary key.
            lock: When ``True``, apply ``SELECT ... FOR UPDATE``.
            include_product_images: When ``True``, also eager-load the product's
                images.

        Returns:
            ProductVariant | None: The variant or ``None``.
        """
        options = [
            selectinload(ProductVariant.product),
            selectinload(ProductVariant.color),
            selectinload(ProductVariant.inventory),
        ]
        if include_product_images:
            options.append(selectinload(ProductVariant.product).selectinload(Product.images))
        stmt = select(ProductVariant).where(ProductVariant.id == variant_id).options(*options)
        if lock:
            stmt = stmt.with_for_update()
        return session.scalar(stmt)

    @staticmethod
    def find_inventory(
        session: Session,
        variant_id: int,
        *,
        lock: bool = False,
    ) -> Inventory | None:
        """Load the inventory row for a variant.

        Args:
            session: Active SQLAlchemy session.
            variant_id: Product variant primary key.
            lock: When ``True``, apply ``SELECT ... FOR UPDATE``.

        Returns:
            Inventory | None: The inventory row or ``None``.
        """
        stmt = select(Inventory).where(Inventory.variant_id == variant_id)
        if lock:
            stmt = stmt.with_for_update()
        return session.scalar(stmt)

    @staticmethod
    def find_variant(
        session: Session,
        product_id: str,
        color_name: str,
        size: str,
        *,
        lock: bool = False,
    ) -> ProductVariant | None:
        """Find an active variant by catalog product, color name and size.

        Args:
            session: Active SQLAlchemy session.
            product_id: External catalog key of the product.
            color_name: English color name.
            size: Variant size label.
            lock: When ``True``, apply ``SELECT ... FOR UPDATE``.

        Returns:
            ProductVariant | None: The matching active variant or ``None``.
        """
        stmt = (
            select(ProductVariant)
            .join(Product)
            .join(Color)
            .where(
                Product.catalog_key == product_id,
                Product.is_active.is_(True),
                ProductVariant.is_active.is_(True),
                Color.name == color_name,
                ProductVariant.size == size,
            )
            .options(
                selectinload(ProductVariant.product),
                selectinload(ProductVariant.color),
                selectinload(ProductVariant.inventory),
            )
        )
        if lock:
            stmt = stmt.with_for_update()
        return session.scalar(stmt)

    @staticmethod
    def order_by_idempotency_key(
        session: Session,
        user_id: int,
        idempotency_key: str,
    ) -> Order | None:
        """Look up a user's order by idempotency key.

        Args:
            session: Active SQLAlchemy session.
            user_id: Owning user primary key.
            idempotency_key: Client-supplied idempotency key.

        Returns:
            Order | None: The matching order with item/variant details loaded,
            or ``None``.
        """
        return session.scalar(
            select(Order)
            .where(
                Order.user_id == user_id,
                Order.idempotency_key == idempotency_key,
            )
            .options(
                selectinload(Order.items).selectinload(OrderItem.variant).selectinload(ProductVariant.color),
                selectinload(Order.items).selectinload(OrderItem.variant).selectinload(ProductVariant.product),
            )
        )

    @staticmethod
    def order_for_user(
        session: Session,
        user_id: int,
        order_number: str,
    ) -> Order | None:
        """Fetch one of a user's orders by its public order number.

        Args:
            session: Active SQLAlchemy session.
            user_id: Owning user primary key.
            order_number: Public order identifier.

        Returns:
            Order | None: The matching order with item/variant details loaded,
            or ``None``.
        """
        return session.scalar(
            select(Order)
            .where(Order.order_number == order_number, Order.user_id == user_id)
            .options(
                selectinload(Order.items).selectinload(OrderItem.variant).selectinload(ProductVariant.color),
                selectinload(Order.items).selectinload(OrderItem.variant).selectinload(ProductVariant.product),
            )
        )

    @staticmethod
    def orders_for_user(session: Session, user_id: int) -> list[Order]:
        """List all orders for a user, newest first.

        Args:
            session: Active SQLAlchemy session.
            user_id: Owning user primary key.

        Returns:
            list[Order]: Orders ordered by creation time (then id), descending,
            with item/variant details loaded.
        """
        return session.scalars(
            select(Order)
            .where(Order.user_id == user_id)
            .order_by(Order.created_at.desc(), Order.id.desc())
            .options(
                selectinload(Order.items).selectinload(OrderItem.variant).selectinload(ProductVariant.color),
                selectinload(Order.items).selectinload(OrderItem.variant).selectinload(ProductVariant.product),
            )
        ).all()

    @staticmethod
    def find_user_by_id(session: Session, user_id: int) -> User | None:
        """Fetch a user by primary key.

        Args:
            session: Active SQLAlchemy session.
            user_id: User primary key.

        Returns:
            User | None: The user or ``None``.
        """
        return session.scalar(select(User).where(User.id == user_id))

    @staticmethod
    def find_user_by_email(session: Session, email: str) -> User | None:
        """Fetch a user by email, case-insensitively.

        Args:
            session: Active SQLAlchemy session.
            email: Email address to match after trimming/lowercasing.

        Returns:
            User | None: The user or ``None``.
        """
        return session.scalar(select(User).where(func.lower(User.email) == email.strip().lower()))

    @staticmethod
    def create_user(
        session: Session,
        *,
        account_type: str = "guest",
        role: str = "customer",
        email: str | None = None,
        password_hash: str | None = None,
        full_name: str | None = None,
        phone: str | None = None,
    ) -> User:
        """Create and flush a new user row.

        Args:
            session: Active SQLAlchemy session.
            account_type: ``guest`` or ``registered`` account kind.
            role: Authorization role, typically ``customer`` or ``admin``.
            email: Optional email, normalized to trimmed lowercase.
            password_hash: Optional pre-hashed password.
            full_name: Optional display name.
            phone: Optional phone number.

        Returns:
            User: The newly persisted user with its generated id.
        """
        user = User(
            account_type=account_type,
            role=role,
            email=email.strip().lower() if email else None,
            password_hash=password_hash,
            full_name=full_name,
            phone=phone,
        )
        session.add(user)
        session.flush()
        return user

    @staticmethod
    def create_session(
        session: Session,
        *,
        user_id: int,
        token_hash: str,
        expires_at: datetime,
    ) -> UserSession:
        """Create and flush a persisted login session.

        Args:
            session: Active SQLAlchemy session.
            user_id: Owning user primary key.
            token_hash: Hash of the opaque session token (never the raw token).
            expires_at: Absolute expiry timestamp.

        Returns:
            UserSession: The newly persisted session with its generated id.
        """
        user_session = UserSession(
            user_id=user_id,
            session_token_hash=token_hash,
            expires_at=expires_at,
        )
        session.add(user_session)
        session.flush()
        return user_session

    @staticmethod
    def find_valid_session(session: Session, token_hash: str) -> UserSession | None:
        """Find an unrevoked, unexpired session by token hash.

        Args:
            session: Active SQLAlchemy session.
            token_hash: Hash of the opaque session token.

        Returns:
            UserSession | None: The valid session or ``None``.
        """
        return session.scalar(
            select(UserSession).where(
                UserSession.session_token_hash == token_hash,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > datetime.now(UTC),
            )
        )

    @staticmethod
    def revoke_session(session: Session, token_hash: str) -> bool:
        """Mark a session as revoked.

        Args:
            session: Active SQLAlchemy session.
            token_hash: Hash of the opaque session token.

        Returns:
            bool: ``True`` if an active session was revoked, ``False`` if it was
            missing or already revoked.
        """
        user_session = session.scalar(
            select(UserSession).where(UserSession.session_token_hash == token_hash)
        )
        if user_session and user_session.revoked_at is None:
            user_session.revoked_at = datetime.now(UTC)
            session.flush()
            return True
        return False

    @staticmethod
    def get_or_create_user_cart(session: Session, user_id: int) -> Cart:
        """Return the user's cart, creating one when absent.

        Args:
            session: Active SQLAlchemy session.
            user_id: Owning user primary key.

        Returns:
            Cart: The existing or newly created cart, with items/variants loaded.
        """
        cart = session.scalar(
            select(Cart)
            .where(Cart.user_id == user_id)
            .options(
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product).selectinload(Product.images),
                selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.color),
            )
        )
        if cart is None:
            cart = Cart(user_id=user_id)
            session.add(cart)
            session.flush()
        return cart

    @staticmethod
    def merge_guest_cart(
        session: Session,
        *,
        guest_user_id: int,
        target_user_id: int,
    ) -> None:
        """Merge a guest user's cart into the target user's cart.

        Matching variants have their quantities summed; other items are copied.
        The guest cart and its items are then deleted. A no-op when both ids are
        equal or the guest has no cart/items.

        Args:
            session: Active SQLAlchemy session.
            guest_user_id: User id whose cart is consumed.
            target_user_id: User id whose cart receives the items.

        Returns:
            None: Changes are flushed to the session.
        """
        if guest_user_id == target_user_id:
            return

        guest_cart = session.scalar(
            select(Cart)
            .where(Cart.user_id == guest_user_id)
            .options(selectinload(Cart.items))
        )
        if not guest_cart or not guest_cart.items:
            return

        target_cart = H404dyDB.get_or_create_user_cart(session, target_user_id)
        target_items_by_variant = {item.variant_id: item for item in target_cart.items}

        for g_item in guest_cart.items:
            if g_item.variant_id in target_items_by_variant:
                target_items_by_variant[g_item.variant_id].quantity += g_item.quantity
            else:
                new_item = CartItem(
                    cart_id=target_cart.id,
                    variant_id=g_item.variant_id,
                    quantity=g_item.quantity,
                )
                session.add(new_item)

        # Clear guest cart items first so cascade/orphan handling doesn't conflict
        for item in list(guest_cart.items):
            session.delete(item)
        session.delete(guest_cart)
        session.flush()


__all__ = [
    "DatabaseConfigurationError",
    "H404dyDB",
    "database_is_ready",
    "get_engine",
    "get_session",
    "get_session_factory",
    "initialize_schema",
    "product_payload",
]
