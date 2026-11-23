from fastapi.testclient import TestClient

from api.app.main import app
from api.app.services.database import get_engine, get_session_factory


def test_fetch_products_endpoint_validates_required_pagination_parameters(client):
    missing_category = client.get("/api/v1/fetch-products", params={"pageNumber": 1})
    invalid_page = client.get(
        "/api/v1/fetch-products",
        params={"category": "Accessories", "pageNumber": 0},
    )
    invalid_sort = client.get("/api/v1/products", params={"sort": "recent"})

    assert missing_category.status_code == 422
    assert invalid_page.status_code == 422
    assert invalid_sort.status_code == 422


def test_missing_database_configuration_returns_stable_service_error(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        with TestClient(app) as client:
            response = client.get("/api/v1/products")

        assert response.status_code == 503
        assert response.json() == {"detail": "Database unavailable"}
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()


def test_development_startup_automatically_creates_and_seeds_database(monkeypatch, tmp_path):
    db_file = tmp_path / "dev_auto_seed.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("APP_ENV", "development")
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        # First startup: creates schema and seeds
        with TestClient(app) as client:
            response = client.get("/api/v1/products")
            assert response.status_code == 200
            data = response.json()
            assert data["totalCount"] > 0
            first_count = data["totalCount"]

        # Second startup: idempotent run does not duplicate records
        with TestClient(app) as client:
            response = client.get("/api/v1/products")
            assert response.status_code == 200
            assert response.json()["totalCount"] == first_count
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()


def test_production_startup_initializes_schema_without_seeding(monkeypatch, tmp_path):
    db_file = tmp_path / "prod_no_seed.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("APP_ENV", "production")
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        with TestClient(app) as client:
            response = client.get("/api/v1/products")
            assert response.status_code == 200
            assert response.json()["totalCount"] == 0
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()

