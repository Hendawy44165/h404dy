import logging
import os
from dotenv import load_dotenv
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.requests import Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from .router.router import router
from .seed import seed_catalog
from .services.database import (
    DatabaseConfigurationError,
    database_is_ready,
    get_session_factory,
    initialize_schema,
)

logger = logging.getLogger(__name__)
load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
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
app.include_router(router, prefix="/api/v1")


async def database_unavailable_handler(
    request: Request,
    error: Exception,
) -> JSONResponse:
    logger.error(
        "Storefront database request failed for %s (%s)",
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
    if not database_is_ready():
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {"status": "ok", "database": "connected"}
