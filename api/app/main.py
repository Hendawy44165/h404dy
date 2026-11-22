from fastapi import FastAPI

from .router.router import router

app = FastAPI(title="H404DY API", version="0.1.0")
app.include_router(router, prefix="/api/v1")
