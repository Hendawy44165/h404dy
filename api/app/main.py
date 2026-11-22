import logging

from fastapi import FastAPI, HTTPException
from fastapi.requests import Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from .router.router import router
from .services.database import DatabaseConfigurationError, database_is_ready

logger = logging.getLogger(__name__)
app = FastAPI(title="H404DY API", version="0.1.0")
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
