from typing import Any

from ..models.fetch_products import (
    FetchProductResponse,
    FetchProductsResponse,
    NoItemsFoundResponse,
)
from .database import DatabaseService

PRODUCTS_PER_PAGE = 8


class CategoryNotFoundError(Exception):
    pass


class ProductService:
    @staticmethod
    def fetch_products_page_by_category(
        category: str,
        page_number: int,
    ) -> FetchProductsResponse | NoItemsFoundResponse:
        if not DatabaseService.category_exists(category):
            raise CategoryNotFoundError

        #! this uses the wrong schema
        products = DatabaseService.fetch_products_by_category(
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
        return FetchProductResponse.model_validate({
            **product,
            "inStock": in_stock,
            "outOfStock": not in_stock,
        })
