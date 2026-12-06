"""Pydantic query schema for catalog listing and filtering.

Models the validated query-string parameters accepted by the product catalog
endpoint, including pagination bounds and the allowed sort orders.
"""

from typing import Literal

from pydantic import BaseModel, Field


class ProductQuery(BaseModel):
    """Validated filters and pagination for a catalog search.

    Fields:
        q: Free-text query.
        size / color_name: Optional variant filters.
        material: Optional fabric filter.
        in_stock: Optional stock availability filter.
        min_price / max_price: Optional non-negative price bounds.
        sort: Optional ordering, ``price-asc`` or ``price-desc``.
        offset: Non-negative page offset.
        limit: Page size, 1-24 (default 8).
        featured / campaign: Optional merchandising flag filters.
    """

    q: str = ""
    size: list[str] = Field(default_factory=list)
    color_name: list[str] = Field(default_factory=list)
    material: str = ""
    in_stock: bool | None = None
    min_price: int | None = Field(default=None, ge=0)
    max_price: int | None = Field(default=None, ge=0)
    sort: Literal["price-asc", "price-desc"] | None = None
    offset: int = Field(default=0, ge=0)
    limit: int = Field(default=8, ge=1, le=24)
    featured: bool | None = None
    campaign: bool | None = None
