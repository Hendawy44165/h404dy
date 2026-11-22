from unittest.mock import Mock

from api.app.models.fetch_categories import (
    FetchCategoriesResponse,
    FetchCategoryResponse,
)
from api.app.services.database import DatabaseConfigurationError, DatabaseService
from api.app.services.fetch_categories import (
    CategoryDatabaseError,
    CategoryService,
)


def test_endpoint_calls_category_service_and_returns_categories(monkeypatch, client):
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

    response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {"name": "Accessories", "slug": "accessories"},
            {"name": "Heavyweight basics", "slug": "heavyweight-basics"},
        ]
    }
    assert service_mock.call_count == 1
    assert service_mock.call_args.args[0] is not None


def test_endpoint_returns_empty_items(monkeypatch, client):
    monkeypatch.setattr(
        CategoryService,
        "fetch_categories",
        Mock(return_value=FetchCategoriesResponse(items=[])),
    )

    response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_endpoint_returns_generic_database_error(monkeypatch, client):
    monkeypatch.setattr(
        CategoryService,
        "fetch_categories",
        Mock(side_effect=CategoryDatabaseError),
    )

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

    session = Mock()
    response = CategoryService.fetch_categories(session)

    fetch_mock.assert_called_once_with(session)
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
        Mock(side_effect=DatabaseConfigurationError("DATABASE_URL is required")),
    )

    try:
        CategoryService.fetch_categories(Mock())
        assert False, "Expected CategoryDatabaseError"
    except CategoryDatabaseError:
        pass


def test_database_service_returns_active_deduplicated_categories(seeded_client):
    categories = seeded_client.get("/api/v1/fetch-categories").json()["items"]

    slugs = [category["slug"] for category in categories]
    assert slugs == sorted(set(slugs))
    assert all(category["name"] and category["slug"] for category in categories)
