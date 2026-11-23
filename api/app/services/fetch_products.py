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
    pass


class ProductService:
    @staticmethod
    def fetch_products_page_by_category(
        session: Session,
        category: str,
        page_number: int,
    ) -> FetchProductsResponse | NoItemsFoundResponse:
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
