from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database.database import get_session
from ..models.catalog import ProductQuery
from ..services.catalog import CatalogService
from ..services.commerce_errors import CommerceError

router = APIRouter()


def _raise_http_error(error: CommerceError) -> None:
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
    try:
        return CatalogService.get_product(session, slug)
    except CommerceError as error:
        _raise_http_error(error)
