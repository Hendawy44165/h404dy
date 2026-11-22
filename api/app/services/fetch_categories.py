from pydantic import ValidationError

from ..models.fetch_categories import (
    FetchCategoriesResponse,
    FetchCategoryResponse,
)
from .database import DatabaseService


class CategoryDatabaseError(Exception):
    pass


class CategoryService:
    @staticmethod
    def fetch_categories() -> FetchCategoriesResponse:
        try:
            rows = DatabaseService.fetch_categories()
            items = [
                FetchCategoryResponse(
                    name=row["name"],
                    slug=row["slug"],
                )
                for row in rows
            ]
        except (KeyError, TypeError, ValidationError, NotImplementedError) as error:
            raise CategoryDatabaseError from error
        except Exception as error:
            raise CategoryDatabaseError from error

        unique_items: dict[str, FetchCategoryResponse] = {}
        for item in items:
            unique_items.setdefault(item.slug, item)

        sorted_items = sorted(unique_items.values(), key=lambda item: item.slug)
        return FetchCategoriesResponse(items=sorted_items)
