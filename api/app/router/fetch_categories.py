"""Category fetching endpoint.

Exposes ``GET /fetch-categories``, returning the list of distinct category
slugs and names for the storefront. Database failures are reported as a 503
response rather than propagating an exception.
"""

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from ..database.database import get_session
from ..models.fetch_categories import (
    FetchCategoriesErrorResponse,
    FetchCategoriesResponse,
)
from ..services.fetch_categories import (
    CategoryDatabaseError,
    CategoryService,
)

router = APIRouter()


@router.get(
    "/fetch-categories",
    response_model=FetchCategoriesResponse,
    responses={
        503: {"model": FetchCategoriesErrorResponse},
    },
)
def fetch_categories_endpoint(
    session: Session = Depends(get_session),
) -> FetchCategoriesResponse | JSONResponse:
    """Return all storefront categories.

    HTTP: ``GET /fetch-categories``. Public endpoint (no authentication).

    Args:
        session: The database session.

    Returns:
        A :class:`FetchCategoriesResponse` with unique categories sorted by
        slug, or a 503 ``JSONResponse`` when the database cannot be queried.
    """
    try:
        return CategoryService.fetch_categories(session)
    except CategoryDatabaseError:
        return JSONResponse(
            status_code=503,
            content=FetchCategoriesErrorResponse(detail="Unable to fetch categories").model_dump(),
        )
