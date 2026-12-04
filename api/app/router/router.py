"""Aggregate application router.

Collects the feature routers (authentication, cart, catalog, category and
product fetching, and orders) into a single ``APIRouter`` instance that the
FastAPI application mounts. No endpoint logic lives here; this module only
wires the sub-routers together.
"""

from fastapi import APIRouter

from .auth import router as auth_router
from .cart import router as cart_router
from .catalog import router as catalog_router
from .fetch_categories import router as fetch_categories_router
from .fetch_products import router as fetch_products_router
from .orders import router as orders_router

router = APIRouter()
router.include_router(auth_router)
router.include_router(cart_router)
router.include_router(catalog_router)
router.include_router(fetch_categories_router)
router.include_router(fetch_products_router)
router.include_router(orders_router)
