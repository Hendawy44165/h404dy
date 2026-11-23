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
