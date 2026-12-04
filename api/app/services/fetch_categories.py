"""Category fetching service.

Reads distinct categories from the database, validates each row into the
response model, de-duplicates by slug, and returns them sorted by slug.
Database and validation failures are normalized into :class:`CategoryDatabaseError`.
"""

from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..models.fetch_categories import (
    FetchCategoriesResponse,
    FetchCategoryResponse,
)
from ..database.database import DatabaseConfigurationError, H404dyDB


class CategoryDatabaseError(Exception):
    """Raised when categories cannot be read or validated from the database."""
    pass


class CategoryService:
    """Stateless service for listing storefront categories."""

    @staticmethod
    def fetch_categories(session: Session) -> FetchCategoriesResponse:
        """Fetch unique categories ordered by slug.

        Args:
            session: The active database session.

        Returns:
            A :class:`FetchCategoriesResponse` containing de-duplicated
            categories sorted by slug.

        Raises:
            CategoryDatabaseError: If the database query fails or a returned
                row cannot be validated into a category model.
        """
        try:
            rows = H404dyDB.fetch_categories(session)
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
