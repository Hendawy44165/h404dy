from fastapi import APIRouter

from .auth import router as auth_router
from .fetch_categories import router as fetch_categories_router
from .fetch_products import router as fetch_products_router
from .storefront import router as storefront_router

router = APIRouter()
router.include_router(auth_router)
router.include_router(fetch_categories_router)
router.include_router(fetch_products_router)
router.include_router(storefront_router)
