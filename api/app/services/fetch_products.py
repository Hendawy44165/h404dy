"""Product fetching service.

Implements paginated product lookup by category. The service verifies that
the category exists, returns a fixed-size page of products, and normalizes
each product record (including computed stock flags) into the response model.
"""

from typing import Any

from sqlalchemy.orm import Session

from ..models.fetch_products import (
    FetchProductResponse,
    FetchProductsResponse,
    NoItemsFoundResponse,
)
from ..database.database import H404dyDB

PRODUCTS_PER_PAGE = 8


class CategoryNotFoundError(Exception):
    """Raised when the requested category does not exist."""
    pass


class ProductService:
    """Stateless service for fetching products by category."""

    @staticmethod
    def fetch_products_page_by_category(
        session: Session,
        category: str,
        page_number: int,
    ) -> FetchProductsResponse | NoItemsFoundResponse:
        """Return one page of products for a category.

        Args:
            session: The active database session.
            category: The category slug to query.
            page_number: One-based page number.

        Returns:
            A :class:`FetchProductsResponse` with the page's products, or a
            :class:`NoItemsFoundResponse` when the page is empty.

        Raises:
            CategoryNotFoundError: If the category does not exist.
        """
        if not H404dyDB.category_exists(session, category):
            raise CategoryNotFoundError

        products = H404dyDB.fetch_products_by_category(
            session,
            category,
            offset=(page_number - 1) * PRODUCTS_PER_PAGE,
            limit=PRODUCTS_PER_PAGE,
        )
        if not products:
            return NoItemsFoundResponse(page_number=page_number)

        return FetchProductsResponse(
            items=[ProductService._product_response(product) for product in products],
            page_number=page_number,
        )

    @staticmethod
    def _product_response(product: dict[str, Any]) -> FetchProductResponse:
        """Convert a raw product record into the API response model.

        Derives ``inStock`` (any inventory quantity greater than zero) and its
        complement ``outOfStock`` from the per-color, per-size inventory map.

        Args:
            product: A product record, optionally containing
                ``inventoryByColor`` or ``inventory_by_color``.

        Returns:
            The validated :class:`FetchProductResponse`.

        Raises:
            ValueError: If the product record has no inventory data.
        """
        inventory_by_color = product.get("inventoryByColor", product.get("inventory_by_color"))
        if inventory_by_color is None:
            raise ValueError("Product inventory is missing")
        in_stock = any(quantity > 0 for sizes in inventory_by_color.values() for quantity in sizes.values())
        return FetchProductResponse.model_validate(
            {
                **product,
                "inStock": in_stock,
                "outOfStock": not in_stock,
            }
        )
