import json
import re
from pathlib import Path
from typing import Any


CATALOG_FILE = Path(__file__).resolve().parent.parent.parent / "seed" / "catalog.json"


def slugify_category(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug


class DatabaseService:
    @staticmethod
    def fetch_categories() -> list[dict[str, str]]:
        with CATALOG_FILE.open(encoding="utf-8") as seed_file:
            records = json.load(seed_file)

        categories: dict[str, dict[str, str]] = {}
        for record in records:
            if record.get("isActive", True) is False:
                continue
            name = record.get("category")
            if not isinstance(name, str) or not name.strip():
                continue
            name = name.strip()
            slug = slugify_category(name)
            if slug:
                categories.setdefault(slug, {"name": name, "slug": slug})

        return sorted(categories.values(), key=lambda category: category["slug"])

    @staticmethod
    def category_exists(category: str) -> bool:
        category_slug = category.strip().lower()
        return any(
            slugify_category(record["category"]) == category_slug
            for record in DatabaseService._load_catalog()
            if record.get("isActive", True) is not False
        )

    @staticmethod
    def fetch_products_by_category(
        category: str,
        *,
        offset: int,
        limit: int,
    ) -> list[dict[str, Any]]:
        category_slug = category.strip().lower()
        records = [
            record for record in DatabaseService._load_catalog()
            if record.get("isActive", True) is not False
            and slugify_category(record["category"]) == category_slug
        ]
        return records[offset:offset + limit]

    @staticmethod
    def fetch_catalog() -> list[dict[str, Any]]:
        return DatabaseService._load_catalog()

    @staticmethod
    def fetch_product_by_slug(slug: str) -> dict[str, Any] | None:
        slug = slug.strip().lower()
        return next((
            record for record in DatabaseService._load_catalog()
            if record.get("isActive", True) is not False
            and record["slug"].lower() == slug
        ), None)

    @staticmethod
    def fetch_product_by_id(product_id: str) -> dict[str, Any] | None:
        return next((
            record for record in DatabaseService._load_catalog()
            if record.get("id") == product_id
        ), None)

    @staticmethod
    def _load_catalog() -> list[dict[str, Any]]:
        with CATALOG_FILE.open(encoding="utf-8") as seed_file:
            return json.load(seed_file)
