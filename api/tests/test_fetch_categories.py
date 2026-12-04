"""Tests for the fetch-categories endpoint and its service/database layers.

Covers endpoint delegation to the category service, empty result handling,
mapping database failures to HTTP 503, service-side deduplication and sorting,
domain-error translation, and an end-to-end check against seeded data.
"""

from unittest.mock import Mock

from api.app.models.fetch_categories import (
    FetchCategoriesResponse,
    FetchCategoryResponse,
)
from api.app.database.database import DatabaseConfigurationError, H404dyDB
from api.app.services.fetch_categories import (
    CategoryDatabaseError,
    CategoryService,
)


def test_endpoint_calls_category_service_and_returns_categories(monkeypatch, client):
    """Return the service's categories and call the service exactly once.

    Replaces ``CategoryService.fetch_categories`` with a mock and asserts the
    serialized response matches and the service received an active session.
    """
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
    """Return an empty ``items`` list when the service finds no categories.

    Mocks the service with an empty response and asserts a 200 with the empty
    payload.
    """
    monkeypatch.setattr(
        CategoryService,
        "fetch_categories",
        Mock(return_value=FetchCategoriesResponse(items=[])),
    )

    response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_endpoint_returns_generic_database_error(monkeypatch, client):
    """Map a service database error to a generic 503 response.

    Makes the service raise ``CategoryDatabaseError`` and asserts the 503
    detail does not leak implementation details.
    """
    monkeypatch.setattr(
        CategoryService,
        "fetch_categories",
        Mock(side_effect=CategoryDatabaseError),
    )

    response = client.get("/api/v1/fetch-categories")

    assert response.status_code == 503
    assert response.json() == {"detail": "Unable to fetch categories"}


def test_service_delegates_to_database_and_deduplicates(monkeypatch):
    """Deduplicate and sort categories returned by the database layer.

    Mocks the DB to return a duplicate category list and asserts the service
    calls it once with the session and returns unique, name-sorted items.
    """
    fetch_mock = Mock(
        return_value=[
            {"name": "Utility wear", "slug": "utility-wear"},
            {"name": "Accessories", "slug": "accessories"},
            {"name": "Utility wear", "slug": "utility-wear"},
        ]
    )
    monkeypatch.setattr(H404dyDB, "fetch_categories", fetch_mock)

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
    """Translate a database configuration failure into ``CategoryDatabaseError``.

    Mocks the DB layer to raise ``DatabaseConfigurationError`` and asserts the
    service raises its domain error instead.
    """
    monkeypatch.setattr(
        H404dyDB,
        "fetch_categories",
        Mock(side_effect=DatabaseConfigurationError("DATABASE_URL is required")),
    )

    try:
        CategoryService.fetch_categories(Mock())
        assert False, "Expected CategoryDatabaseError"
    except CategoryDatabaseError:
        pass


def test_database_service_returns_active_deduplicated_categories(seeded_client):
    """Return unique, sorted, populated categories from the seeded database.

    Calls the endpoint and asserts slugs are sorted and unique and that every
    category has both a name and a slug.
    """
    categories = seeded_client.get("/api/v1/fetch-categories").json()["items"]

    slugs = [category["slug"] for category in categories]
    assert slugs == sorted(set(slugs))
    assert all(category["name"] and category["slug"] for category in categories)
