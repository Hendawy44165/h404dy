"""Paginated product fetching endpoint.

Exposes ``GET /fetch-products``, returning a page of products for a given
category. Missing categories yield a 404 response and unimplemented product
fetching yields a 501 response, both as structured error payloads.
"""

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from ..database.database import get_session
from ..models.fetch_products import (
    FetchProductsErrorResponse,
    FetchProductsRequest,
    FetchProductsResponse,
    NoItemsFoundResponse,
)
from ..services.fetch_products import (
    CategoryNotFoundError,
    ProductService,
)

router = APIRouter()


@router.get(
    "/fetch-products",
    response_model=FetchProductsResponse | NoItemsFoundResponse,
    responses={
        404: {"model": FetchProductsErrorResponse},
        501: {"model": FetchProductsErrorResponse},
    },
)
def fetch_products_endpoint(
    session: Session = Depends(get_session),
    category: str = Query(min_length=1),
    page_number: int = Query(ge=1, alias="pageNumber"),
) -> FetchProductsResponse | NoItemsFoundResponse | JSONResponse:
    """Return a page of products for a category.

    HTTP: ``GET /fetch-products``. Public endpoint (no authentication).

    Args:
        session: The database session.
        category: The category slug to fetch products for (required,
            non-empty).
        page_number: One-based page number (query alias ``pageNumber``).

    Returns:
        A :class:`FetchProductsResponse` with the page's items, a
        :class:`NoItemsFoundResponse` when the page is empty, or a structured
        ``JSONResponse`` for error cases (404 unknown category, 501 not
        implemented).
    """
    request = FetchProductsRequest(category=category, page_number=page_number)
    try:
        return ProductService.fetch_products_page_by_category(
            session,
            request.category,
            request.page_number,
        )
    except CategoryNotFoundError:
        return JSONResponse(
            status_code=404,
            content=FetchProductsErrorResponse(detail="Unable to fetch products").model_dump(),
        )
    except NotImplementedError:
        return JSONResponse(
            status_code=501,
            content=FetchProductsErrorResponse(detail="Product fetching is not implemented").model_dump(),
        )
