from typing import Any

from sqlalchemy.orm import Session

from ..database.database import H404dyDB
from ..models.catalog import ProductQuery
from .commerce_errors import CommerceNotFound


class CatalogService:
    @staticmethod
    def list_products(session: Session, query: ProductQuery) -> dict[str, Any]:
        values = query.model_dump()
        values["color_names"] = values.pop("color_name")
        records, total = H404dyDB.fetch_catalog(session, **values)
        next_offset = query.offset + query.limit if query.offset + query.limit < total else None
        return {"items": records, "totalCount": total, "nextOffset": next_offset}

    @staticmethod
    def get_product(session: Session, slug: str) -> dict[str, Any]:
        product = H404dyDB.fetch_product_by_slug(session, slug)
        if product is None:
            raise CommerceNotFound("المنتج غير موجود")
        return product
