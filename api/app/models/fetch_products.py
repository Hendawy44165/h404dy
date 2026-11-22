from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class FetchProductsModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
    )


class FetchProductsRequest(FetchProductsModel):
    category: str = Field(min_length=1)
    page_number: int = Field(ge=1)


#! this doesn't match the store.dbml schema
class FetchProductResponse(FetchProductsModel):
    id: str
    slug: str
    name_en: str
    name_ar: str
    description_ar: str
    price: int
    original_price: int
    colors: list[dict[str, Any]]
    sizes: list[str]
    category: str
    tags: list[str]
    featured: bool
    campaign: bool
    in_stock: bool
    out_of_stock: bool
    badge: str | None = None
    image: str
    image_alt: str
    gallery: list[str]
    fit_profile: str | None = None
    recommended_size: str | None = None
    measurement_guide: dict[str, Any] | None = None
    inventory_by_color: dict[str, dict[str, int]]
    details: dict[str, Any]


class FetchProductsResponse(FetchProductsModel):
    items: list[FetchProductResponse]
    page_number: int


class NoItemsFoundResponse(FetchProductsModel):
    status: Literal["no_items_found"] = "no_items_found"
    message: str = "No items found"
    page_number: int


class FetchProductsErrorResponse(FetchProductsModel):
    detail: str
