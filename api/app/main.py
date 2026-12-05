"""FastAPI application factory, lifespan bootstrap and global error handling.

This module builds the ``app`` object served in production, wires the versioned
API router under ``/api/v1``, initializes the database schema (and optional
development seed) during startup, maps database failures to HTTP 503
responses, and exposes a ``/health`` readiness endpoint.
"""

import logging
import os
from dotenv import load_dotenv
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.requests import Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from .middleware.auth import AuthGuardMiddleware
from .router.router import router
from .seed import seed_catalog
from .database.database import (
    DatabaseConfigurationError,
    database_is_ready,
    get_session_factory,
    initialize_schema,
)

logger = logging.getLogger(__name__)
load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application startup and shutdown work.

    On startup, creates the database tables and, when ``APP_ENV`` is
    ``development``, seeds the catalog and demo admin user. Bootstrap failures
    are logged rather than raised so the process can still start and surface
    readiness failures through ``/health``. Shutdown currently performs no work.

    Args:
        app: The FastAPI application whose lifespan is being managed.

    Yields:
        None: Control returns to FastAPI while the application is running.
    """
    app_env = os.getenv("APP_ENV", "").strip().lower()
    try:
        initialize_schema()
        logger.info("Database schema initialized successfully.")
        if app_env == "development":
            with get_session_factory()() as session:
                count = seed_catalog(session)
            logger.info("Seeded %d catalog products for development environment.", count)
    except (DatabaseConfigurationError, SQLAlchemyError, RuntimeError) as error:
        logger.error(
            "Database startup bootstrap failed (%s): %s",
            type(error).__name__,
            error,
        )
    yield


app = FastAPI(title="H404DY API", version="0.1.0", lifespan=lifespan)
app.add_middleware(AuthGuardMiddleware)
app.include_router(router, prefix="/api/v1")


async def database_unavailable_handler(
    request: Request,
    error: Exception,
) -> JSONResponse:
    """Translate database failures into a generic HTTP 503 response.

    Logs the failed method and exception type without leaking internals, then
    returns a JSON body ``{"detail": "Database unavailable"}``.

    Args:
        request: The incoming request that triggered the failure.
        error: The database configuration or SQLAlchemy exception.

    Returns:
        JSONResponse: A 503 payload indicating the database is unavailable.
    """
    logger.error(
        "Customer database request failed for %s (%s)",
        request.method,
        type(error).__name__,
    )
    return JSONResponse(
        status_code=503,
        content={"detail": "Database unavailable"},
    )


app.add_exception_handler(DatabaseConfigurationError, database_unavailable_handler)
app.add_exception_handler(SQLAlchemyError, database_unavailable_handler)


@app.get("/health")
def health() -> dict[str, str]:
    """Report API and database readiness.

    Executes a lightweight database probe; if it fails, raises an HTTP 503.

    Returns:
        dict[str, str]: ``{"status": "ok", "database": "connected"}`` when the
        database answers.

    Raises:
        HTTPException: With status 503 and detail ``Database unavailable`` when
        the readiness probe fails.
    """
    if not database_is_ready():
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "connected"}
