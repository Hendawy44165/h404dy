from fastapi import APIRouter

from .fetch_categories import router as fetch_categories_router
from .fetch_products import router as fetch_products_router

router = APIRouter()
router.include_router(fetch_categories_router)
router.include_router(fetch_products_router)
