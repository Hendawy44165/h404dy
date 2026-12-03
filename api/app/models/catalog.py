from typing import Literal

from pydantic import BaseModel, Field


class ProductQuery(BaseModel):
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
