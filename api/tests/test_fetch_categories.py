from unittest.mock import Mock

from fastapi.testclient import TestClient

from api.app.main import app
from api.app.models.fetch_categories import (
    FetchCategoriesResponse,
    FetchCategoryResponse,
)
from api.app.services.database import DatabaseService
from api.app.services.fetch_categories import (
    CategoryDatabaseError,
    CategoryService,
)


def test_endpoint_calls_category_service_and_returns_categories(monkeypatch):
    result = FetchCategoriesResponse(
        items=[
            FetchCategoryResponse(name="Accessories", slug="accessories"),
            FetchCategoryResponse(
                name="Heavyweight basics",
                slug="heavyweight-basics",
            ),
        ]
    )
    service_mock = Mock(return_value=result)
    monkeypatch.setattr(CategoryService, "fetch_categories", service_mock)

    with TestClient(app) as client:
        response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {"name": "Accessories", "slug": "accessories"},
            {"name": "Heavyweight basics", "slug": "heavyweight-basics"},
        ]
    }
    service_mock.assert_called_once_with()


def test_endpoint_returns_empty_items(monkeypatch):
    monkeypatch.setattr(
        CategoryService,
        "fetch_categories",
        Mock(return_value=FetchCategoriesResponse(items=[])),
    )

    with TestClient(app) as client:
        response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_endpoint_returns_generic_database_error(monkeypatch):
    monkeypatch.setattr(
        CategoryService,
        "fetch_categories",
        Mock(side_effect=CategoryDatabaseError),
    )

    with TestClient(app) as client:
        response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 503
    assert response.json() == {"detail": "Unable to fetch categories"}


def test_service_delegates_to_database_and_deduplicates(monkeypatch):
    fetch_mock = Mock(
        return_value=[
            {"name": "Utility wear", "slug": "utility-wear"},
            {"name": "Accessories", "slug": "accessories"},
            {"name": "Utility wear", "slug": "utility-wear"},
        ]
    )
    monkeypatch.setattr(DatabaseService, "fetch_categories", fetch_mock)

    response = CategoryService.fetch_categories()

    fetch_mock.assert_called_once_with()
    assert response.model_dump(by_alias=True) == {
        "items": [
            {"name": "Accessories", "slug": "accessories"},
            {"name": "Utility wear", "slug": "utility-wear"},
        ]
    }


def test_service_maps_database_failure_to_domain_error(monkeypatch):
    monkeypatch.setattr(
        DatabaseService,
        "fetch_categories",
        Mock(side_effect=RuntimeError("sensitive database details")),
    )

    try:
        CategoryService.fetch_categories()
        assert False, "Expected CategoryDatabaseError"
    except CategoryDatabaseError:
        pass


def test_database_service_returns_active_deduplicated_categories():
    categories = DatabaseService.fetch_categories()

    slugs = [category["slug"] for category in categories]
    assert slugs == sorted(set(slugs))
    assert all(category["name"] and category["slug"] for category in categories)
