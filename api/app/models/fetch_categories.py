"""Pydantic response schemas for the categories endpoint.

Provides camelCase serialization helpers and models for successful catalog
category listings and their error response.
"""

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


class FetchCategoriesModel(BaseModel):
    """Base category schema with camelCase aliases and strict extra fields."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
    )


class FetchCategoryResponse(FetchCategoriesModel):
    """A single catalog category.

    Fields:
        name: Display name.
        slug: Lowercase hyphenated URL slug.
    """

    name: str = Field(min_length=1)
    slug: str = Field(min_length=1)


class FetchCategoriesResponse(FetchCategoriesModel):
    """Successful categories listing.

    Fields:
        items: Categories with at least one active product.
    """

    items: list[FetchCategoryResponse]


class FetchCategoriesErrorResponse(FetchCategoriesModel):
    """Error payload for a failed categories request.

    Fields:
        detail: Human-readable error message.
    """

    detail: str
