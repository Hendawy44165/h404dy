from __future__ import annotations

import hashlib
import logging
from datetime import UTC, datetime, timedelta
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
    pass


def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


@lru_cache(maxsize=1)
def get_engine() -> Engine:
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
    return sessionmaker(bind=get_engine(), expire_on_commit=False)


def get_session() -> Generator[Session, None, None]:
    with get_session_factory()() as session:
        yield session


def initialize_schema() -> None:
    Base.metadata.create_all(get_engine())


def database_is_ready() -> bool:
    try:
        with get_session_factory()() as session:
            session.execute(select(1))
    except (DatabaseConfigurationError, SQLAlchemyError) as error:
        logger.error("Database readiness check failed (%s)", type(error).__name__)
        return False
    return True


def _product_options():
    return (
        selectinload(Product.category),
        selectinload(Product.images).selectinload(ProductImage.color),
        selectinload(Product.variants).selectinload(ProductVariant.color),
        selectinload(Product.variants).selectinload(ProductVariant.inventory),
    )


def product_payload(product: Product) -> dict[str, Any]:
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
            },
        )
        if variant.size not in sizes:
            sizes.append(variant.size)
        inventory_by_color.setdefault(color.name, {})[variant.size] = variant.inventory.quantity_on_hand if variant.inventory else 0

    image_rows = sorted(product.images, key=lambda image: image.sort_order)
    gallery = [image.image_url for image in image_rows] or list(product.gallery or [])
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
        "image": gallery[0] if gallery else "",
        "imageAlt": product.image_alt,
        "gallery": gallery,
        "fitProfile": product.fit_profile,
        "recommendedSize": product.recommended_size,
        "measurementGuide": product.measurement_guide,
        "inventoryByColor": inventory_by_color,
        "details": details,
    }


class H404dyDB:
    @staticmethod
    def fetch_categories(session: Session) -> list[dict[str, str]]:
        rows = session.execute(select(Category.name, Category.slug).join(Product, Product.category_id == Category.id).where(Product.is_active.is_(True)).distinct().order_by(Category.slug)).all()
        return [{"name": name, "slug": slug} for name, slug in rows]

    @staticmethod
    def category_exists(session: Session, category: str) -> bool:
        return session.scalar(select(Category.id).join(Product, Product.category_id == Category.id).where(Category.slug == category, Product.is_active.is_(True)).limit(1)) is not None

    @staticmethod
    def fetch_products_by_category(
        session: Session,
        category: str,
        *,
        offset: int,
        limit: int,
    ) -> list[dict[str, Any]]:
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
        product = session.scalar(select(Product).where(Product.slug == slug, Product.is_active.is_(True)).options(*_product_options()))
        return product_payload(product) if product else None

    @staticmethod
    def fetch_product_by_id(session: Session, product_id: str) -> dict[str, Any] | None:
        product = session.scalar(select(Product).where(Product.catalog_key == product_id, Product.is_active.is_(True)).options(*_product_options()))
        return product_payload(product) if product else None

    @staticmethod
    def resolve_guest_cart(
        session: Session,
        raw_token: str | None,
    ) -> tuple[str, Cart]:
        token = raw_token
        user_session = None
        if token:
            token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
            user_session = session.scalar(
                select(UserSession)
                .where(
                    UserSession.session_token_hash == token_hash,
                    UserSession.revoked_at.is_(None),
                    UserSession.expires_at > datetime.now(UTC),
                )
                .with_for_update()
            )

        if user_session is None:
            import secrets

            token = secrets.token_urlsafe(32)
            user = User(account_type="guest", role="customer")
            session.add(user)
            session.flush()
            user_session = UserSession(
                user_id=user.id,
                session_token_hash=hashlib.sha256(token.encode("utf-8")).hexdigest(),
                expires_at=datetime.now(UTC) + timedelta(days=180),
            )
            cart = Cart(user_id=user.id)
            session.add_all([user_session, cart])
            session.flush()
            return token, cart

        user_session.last_seen_at = datetime.now(UTC)
        cart = session.scalar(select(Cart).where(Cart.user_id == user_session.user_id).options(selectinload(Cart.items).selectinload(CartItem.variant).selectinload(ProductVariant.product)))
        if cart is None:
            cart = Cart(user_id=user_session.user_id)
            session.add(cart)
            session.flush()
        return token, cart

    @staticmethod
    def load_cart(session: Session, cart_id: int) -> Cart | None:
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
    def session_user_id(session: Session, raw_token: str | None) -> int | None:
        if not raw_token:
            return None
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        return session.scalar(
            select(UserSession.user_id).where(
                UserSession.session_token_hash == token_hash,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > datetime.now(UTC),
            )
        )

    @staticmethod
    def find_user_by_id(session: Session, user_id: int) -> User | None:
        return session.scalar(select(User).where(User.id == user_id))

    @staticmethod
    def find_user_by_email(session: Session, email: str) -> User | None:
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
        return session.scalar(
            select(UserSession).where(
                UserSession.session_token_hash == token_hash,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > datetime.now(UTC),
            )
        )

    @staticmethod
    def revoke_session(session: Session, token_hash: str) -> bool:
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
        """Merges items from a guest user's cart into the target user's cart and removes the guest cart."""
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
