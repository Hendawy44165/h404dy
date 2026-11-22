from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..models.fetch_categories import (
    FetchCategoriesResponse,
    FetchCategoryResponse,
)
from .database import DatabaseConfigurationError, DatabaseService


class CategoryDatabaseError(Exception):
    pass


class CategoryService:
    @staticmethod
    def fetch_categories(session: Session) -> FetchCategoriesResponse:
        try:
            rows = DatabaseService.fetch_categories(session)
            items = [
                FetchCategoryResponse(
                    name=row["name"],
                    slug=row["slug"],
                )
                for row in rows
            ]
        except (
            KeyError,
            TypeError,
            ValidationError,
            DatabaseConfigurationError,
            SQLAlchemyError,
        ) as error:
            raise CategoryDatabaseError from error

        unique_items: dict[str, FetchCategoryResponse] = {}
        for item in items:
            unique_items.setdefault(item.slug, item)

        sorted_items = sorted(unique_items.values(), key=lambda item: item.slug)
        return FetchCategoriesResponse(items=sorted_items)
