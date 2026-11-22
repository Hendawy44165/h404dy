import json
import os
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Product

CATALOG_FILE = Path(__file__).resolve().parent.parent / "seed" / "catalog.json"
SEED_ALLOWED_ENVIRONMENTS = {"development", "local", "test"}

SEED_TO_MODEL = {
    "id": "id",
    "slug": "slug",
    "nameEn": "name_en",
    "nameAr": "name_ar",
    "descriptionAr": "description_ar",
    "price": "price",
    "originalPrice": "original_price",
    "colors": "colors",
    "sizes": "sizes",
    "category": "category",
    "tags": "tags",
    "featured": "featured",
    "campaign": "campaign",
    "badge": "badge",
    "image": "image",
    "imageAlt": "image_alt",
    "gallery": "gallery",
    "fitProfile": "fit_profile",
    "recommendedSize": "recommended_size",
    "measurementGuide": "measurement_guide",
    "inventoryByColor": "inventory_by_color",
    "details": "details",
}


def load_seed_records() -> list[dict]:
    with CATALOG_FILE.open(encoding="utf-8") as seed_file:
        return json.load(seed_file)


def ensure_demo_seed_allowed(
    environment: str | None = None,
    allow_demo_seed: str | None = None,
) -> None:
    current_environment = (
        environment if environment is not None else os.getenv("APP_ENV", "")
    ).strip().lower()
    explicit_opt_in = (
        allow_demo_seed if allow_demo_seed is not None else os.getenv("ALLOW_DEMO_SEED", "")
    )
    if current_environment not in SEED_ALLOWED_ENVIRONMENTS or explicit_opt_in != "1":
        raise RuntimeError(
            "Demo seeding is allowed only in APP_ENV=development, local, or test "
            "with ALLOW_DEMO_SEED=1."
        )


def seed_catalog(session: Session) -> int:
    ensure_demo_seed_allowed()
    records = load_seed_records()
    with session.begin():
        for record in records:
            values = {
                model_field: record[seed_field]
                for seed_field, model_field in SEED_TO_MODEL.items()
                if seed_field in record
            }
            product = session.scalar(select(Product).where(Product.id == values["id"]))
            if product is None:
                session.add(Product(**values))
            else:
                for field, value in values.items():
                    setattr(product, field, value)
    return len(records)
