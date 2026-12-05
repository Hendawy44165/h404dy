"""Pydantic request/response schemas for the products-by-category endpoint.

Defines the paged category request, the full storefront product payload, the
empty-result response and the error response, all serialized in camelCase.
"""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    """Convert a snake_case identifier to camelCase.

    Args:
        value: Snake-cased field name.

    Returns:
        str: The camelCase form, preserving the first segment as-is.
    """
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class FetchProductsModel(BaseModel):
    """Base product schema with camelCase aliases and strict extra fields."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
    )


class FetchProductsRequest(FetchProductsModel):
    """Request parameters for a paginated category product listing.

    Fields:
        category: Category slug to fetch.
        page_number: One-based page number.
    """

    category: str = Field(min_length=1)
    page_number: int = Field(ge=1)


class FetchProductResponse(FetchProductsModel):
    """Full storefront representation of a product.

    Fields include identity (``id``, ``slug``), localized names and description,
    pricing, colors/sizes, merchandising flags, gallery and image metadata,
    fit guidance, per-color inventory and extra details.
    """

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
    """Successful paged product listing.

    Fields:
        items: Products on the requested page.
        page_number: Echo of the requested page.
    """

    items: list[FetchProductResponse]
    page_number: int


class NoItemsFoundResponse(FetchProductsModel):
    """Empty listing response for a valid category with no products.

    Fields:
        status: Always ``no_items_found``.
        message: Human-readable explanation.
        page_number: Echo of the requested page.
    """

    status: Literal["no_items_found"] = "no_items_found"
    message: str = "No items found"
    page_number: int


class FetchProductsErrorResponse(FetchProductsModel):
    """Error payload for a failed product listing.

    Fields:
        detail: Human-readable error message.
    """

    detail: str
