from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from ..services.database import get_session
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
    try:
        return CategoryService.fetch_categories(session)
    except CategoryDatabaseError:
        return JSONResponse(
            status_code=503,
            content=FetchCategoriesErrorResponse(
                detail="Unable to fetch categories"
            ).model_dump(),
        )
