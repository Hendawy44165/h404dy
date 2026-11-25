import json
import os
import re
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .database.entities import (
    Category,
    Color,
    Inventory,
    Product,
    ProductImage,
    ProductVariant,
    User,
)
from .services.security import hash_password

CATALOG_FILE = Path(__file__).resolve().parent.parent / "seed" / "catalog.json"
SEED_ALLOWED_ENVIRONMENTS = {"development", "local", "test"}


def load_seed_records() -> list[dict[str, Any]]:
    with CATALOG_FILE.open(encoding="utf-8") as seed_file:
        records = json.load(seed_file)
    if not isinstance(records, list) or not all(isinstance(record, dict) for record in records):
        raise ValueError(f"Catalog seed must contain a JSON array of records: {CATALOG_FILE}")
    return records


def ensure_demo_seed_allowed(
    environment: str | None = None,
    allow_demo_seed: str | None = None,
) -> None:
    current_environment = (environment if environment is not None else os.getenv("APP_ENV", "")).strip().lower()
    explicit_opt_in = (allow_demo_seed if allow_demo_seed is not None else os.getenv("ALLOW_DEMO_SEED", "")).strip().lower()
    if current_environment not in SEED_ALLOWED_ENVIRONMENTS:
        raise RuntimeError("Demo seeding is allowed only in APP_ENV=development, local, or test " "with ALLOW_DEMO_SEED=1.")
    if current_environment == "development":
        if explicit_opt_in in {"0", "false", "no"}:
            raise RuntimeError("Demo seeding is allowed only in APP_ENV=development, local, or test " "with ALLOW_DEMO_SEED=1.")
        return
    if explicit_opt_in != "1":
        raise RuntimeError("Demo seeding is allowed only in APP_ENV=development, local, or test " "with ALLOW_DEMO_SEED=1.")


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def _upsert_color(session: Session, value: dict[str, str]) -> Color:
    color = session.scalar(select(Color).where(Color.name == value["name"]))
    if color is None:
        color = Color(name=value["name"], name_ar=value["nameAr"])
        session.add(color)
    color.name_ar = value["nameAr"]
    color.hex_code = value.get("hex")
    color.background = value.get("bg")
    session.flush()
    return color


def _upsert_product(session: Session, record: dict[str, Any]) -> None:
    category_name = record["category"]
    category = session.scalar(select(Category).where(Category.name == category_name))
    if category is None:
        category = Category(name=category_name, slug=_slug(category_name))
        session.add(category)
        session.flush()

    product = session.scalar(
        select(Product)
        .where(Product.catalog_key == record["id"])
        .options(
            selectinload(Product.variants).selectinload(ProductVariant.color),
            selectinload(Product.variants).selectinload(ProductVariant.inventory),
            selectinload(Product.images),
        )
    )
    if product is None:
        product = Product(catalog_key=record["id"], category=category)
        session.add(product)
    product.category = category
    product.name = record["nameEn"]
    product.name_en = record["nameEn"]
    product.name_ar = record["nameAr"]
    product.slug = record["slug"]
    product.description = record.get("descriptionAr")
    product.fabric = record.get("details", {}).get("fabric")
    product.is_active = True
    product.tags = record.get("tags", [])
    product.featured = bool(record.get("featured", False))
    product.campaign = bool(record.get("campaign", False))
    product.badge = record.get("badge")
    product.image_alt = record.get("imageAlt", record["nameEn"])
    product.gallery = record.get("gallery", [record["image"]])
    product.fit_profile = record.get("fitProfile")
    product.recommended_size = record.get("recommendedSize")
    product.measurement_guide = record.get("measurementGuide")
    product.details = record.get("details", {})
    session.flush()

    existing_images = {image.sort_order: image for image in product.images}
    for sort_order, image_url in enumerate(product.gallery):
        image = existing_images.pop(sort_order, None)
        if image is None:
            product.images.append(ProductImage(image_url=image_url, sort_order=sort_order))
        else:
            image.image_url = image_url
    for stale_image in existing_images.values():
        product.images.remove(stale_image)

    existing_variants = {(variant.color.name, variant.size): variant for variant in product.variants}
    active_keys: set[tuple[str, str]] = set()
    sort_order = 0
    for color_data in record.get("colors", []):
        color = _upsert_color(session, color_data)
        for size in record.get("sizes", []):
            key = (color.name, size)
            active_keys.add(key)
            variant = existing_variants.get(key)
            if variant is None:
                variant = ProductVariant(
                    product=product,
                    color=color,
                    size=size,
                    sku=f"{record['id']}-{_slug(color.name)}-{_slug(size)}",
                    price=record["price"],
                    original_price=record["originalPrice"],
                    sort_order=sort_order,
                )
                session.add(variant)
                session.flush()
                variant.inventory = Inventory(quantity_on_hand=int(record.get("inventoryByColor", {}).get(color.name, {}).get(size, 0)))
            else:
                variant.color = color
                variant.price = record["price"]
                variant.original_price = record["originalPrice"]
                variant.is_active = True
                variant.sort_order = sort_order
                if variant.inventory is None:
                    variant.inventory = Inventory()
                variant.inventory.quantity_on_hand = int(record.get("inventoryByColor", {}).get(color.name, {}).get(size, 0))
            sort_order += 1

    for key, variant in existing_variants.items():
        if key not in active_keys:
            variant.is_active = False


def seed_admin_user(session: Session, email: str = "admin@h4o4dy.store", password: str = "admin123456") -> User:
    ensure_demo_seed_allowed()
    admin = session.scalar(select(User).where(User.email == email))
    if admin is None:
        admin = User(
            email=email,
            password_hash=hash_password(password),
            full_name="H404DY Admin",
            role="admin",
            account_type="registered",
        )
        session.add(admin)
        session.flush()
    return admin


def seed_catalog(session: Session) -> int:
    ensure_demo_seed_allowed()
    records = load_seed_records()
    with session.begin():
        for record in records:
            _upsert_product(session, record)
        seed_admin_user(session)
    return len(records)
