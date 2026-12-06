"""Catalog HTTP endpoints.

Exposes product listing with filtering/sorting/pagination and single-product
lookup by slug. Domain errors are translated into HTTP exceptions carrying
the appropriate status code.
"""

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database.database import get_session
from ..models.catalog import ProductQuery
from ..services.catalog import CatalogService
from ..services.commerce_errors import CommerceError

router = APIRouter()


def _raise_http_error(error: CommerceError) -> None:
    """Translate a domain commerce error into an HTTP exception.

    Args:
        error: The commerce error to convert.

    Raises:
        HTTPException: Always, using the error's ``status_code`` and message.
    """
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.get("/products")
def list_products(
    session: Session = Depends(get_session),
    q: str = "",
    size: list[str] = Query(default=[]),
    color_name: list[str] = Query(default=[], alias="colorName"),
    material: str = "",
    in_stock: bool | None = Query(default=None, alias="inStock"),
    min_price: int | None = Query(default=None, ge=0, alias="minPrice"),
    max_price: int | None = Query(default=None, ge=0, alias="maxPrice"),
    sort: Literal["price-asc", "price-desc"] | None = None,
    featured: bool | None = None,
    campaign: bool | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=8, ge=1, le=24),
) -> dict[str, Any]:
    """List catalog products with filtering, sorting and pagination.

    HTTP: ``GET /products``. Public endpoint (no authentication).

    Args:
        session: The database session.
        q: Free-text search term.
        size: One or more size filters.
        color_name: One or more color filters (query alias ``colorName``).
        material: Material filter.
        in_stock: Restrict to in-stock products (query alias ``inStock``).
        min_price: Minimum price bound, in minor units (``minPrice``).
        max_price: Maximum price bound, in minor units (``maxPrice``).
        sort: Sort order, either ``"price-asc"`` or ``"price-desc"``.
        featured: Restrict to featured products.
        campaign: Restrict to campaign products.
        offset: Number of records to skip.
        limit: Page size, between 1 and 24.

    Returns:
        A payload containing ``items``, ``totalCount`` and ``nextOffset``.

    Raises:
        HTTPException: If catalog validation fails, using the commerce error's
            status code.
    """
    try:
        query = ProductQuery(
            q=q,
            size=size,
            color_name=color_name,
            material=material,
            in_stock=in_stock,
            min_price=min_price,
            max_price=max_price,
            sort=sort,
            featured=featured,
            campaign=campaign,
            offset=offset,
            limit=limit,
        )
        return CatalogService.list_products(session, query)
    except CommerceError as error:
        _raise_http_error(error)


@router.get("/products/{slug}")
def get_product(
    slug: str,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Return a single product by its URL slug.

    HTTP: ``GET /products/{slug}``. Public endpoint (no authentication).

    Args:
        slug: The product slug.
        session: The database session.

    Returns:
        The serialized product payload.

    Raises:
        HTTPException: 404 if the product does not exist; other commerce error
            status codes as raised by the service.
    """
    try:
        return CatalogService.get_product(session, slug)
    except CommerceError as error:
        _raise_http_error(error)
