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
        raise NotImplementedError("Category lookup is not implemented")

    @staticmethod
    def fetch_products_by_category(
        category: str,
        *,
        offset: int,
        limit: int,
    ) -> list[dict[str, Any]]:
        raise NotImplementedError("Product lookup is not implemented")
