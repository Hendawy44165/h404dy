"""Catalog service layer.

Provides product search/filtering with pagination and single-product lookup
by slug. It translates the validated query model into database query
parameters and shapes the pagination metadata returned to clients.
"""

from typing import Any

from sqlalchemy.orm import Session

from ..database.database import H404dyDB
from ..models.catalog import ProductQuery
from .commerce_errors import CommerceNotFound


class CatalogService:
    """Stateless service for querying the product catalog."""

    @staticmethod
    def list_products(session: Session, query: ProductQuery) -> dict[str, Any]:
        """Fetch a filtered page of products.

        Converts the query model into database keyword arguments, renaming
        ``color_name`` to ``color_names``, and computes the next offset from
        the total result count.

        Args:
            session: The active database session.
            query: Validated filtering, sorting and pagination parameters.

        Returns:
            A dict with ``items`` (product records), ``totalCount`` and
            ``nextOffset`` (``None`` when the page is the last one).
        """
        values = query.model_dump()
        values["color_names"] = values.pop("color_name")
        records, total = H404dyDB.fetch_catalog(session, **values)
        next_offset = query.offset + query.limit if query.offset + query.limit < total else None
        return {"items": records, "totalCount": total, "nextOffset": next_offset}

    @staticmethod
    def get_product(session: Session, slug: str) -> dict[str, Any]:
        """Fetch a single product by slug.

        Args:
            session: The active database session.
            slug: The product slug.

        Returns:
            The product payload.

        Raises:
            CommerceNotFound: If no product matches the slug.
        """
        product = H404dyDB.fetch_product_by_slug(session, slug)
        if product is None:
            raise CommerceNotFound("المنتج غير موجود")
        return product
