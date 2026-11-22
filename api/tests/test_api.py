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

    with TestClient(app) as client:
        response = client.get("/api/v1/products")

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
