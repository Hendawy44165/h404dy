from unittest.mock import Mock

import pytest

from api.app.models.fetch_products import FetchProductResponse, FetchProductsResponse, NoItemsFoundResponse
from api.app.services.database import DatabaseService
from api.app.services.fetch_products import CategoryNotFoundError, ProductService, PRODUCTS_PER_PAGE


def product_data() -> dict:
    return {
        "id": "test-product",
        "slug": "test-product",
        "name_en": "Test product",
        "name_ar": "منتج تجريبي",
        "description_ar": "وصف",
        "price": 100,
        "original_price": 120,
        "colors": [],
        "sizes": [],
        "category": "Accessories",
        "tags": [],
        "featured": False,
        "campaign": False,
        "badge": None,
        "image": "/images/test.webp",
        "image_alt": "Test product",
        "gallery": ["/images/test.webp"],
        "fit_profile": None,
        "recommended_size": None,
        "measurement_guide": None,
        "inventory_by_color": {"Black": {"M": 0}},
        "details": {"fabric": "cotton"},
    }


def test_endpoint_calls_product_service_and_returns_no_items_schema(monkeypatch, client):
    service_mock = Mock(return_value=NoItemsFoundResponse(page_number=3))
    monkeypatch.setattr(ProductService, "fetch_products_page_by_category", service_mock)

    response = client.get(
        "/api/v1/fetch-products",
        params={"category": "Accessories", "pageNumber": 3},
    )

    assert response.status_code == 200
    assert response.json() == {
        "status": "no_items_found",
        "message": "No items found",
        "pageNumber": 3,
    }
    assert service_mock.call_count == 1
    assert service_mock.call_args.args[1:] == ("Accessories", 3)


def test_endpoint_returns_exact_product_schema_including_stock_and_images(monkeypatch, client):
    result = FetchProductsResponse(
        items=[FetchProductResponse(**product_data(), in_stock=False, out_of_stock=True)],
        page_number=2,
    )
    service_mock = Mock(return_value=result)
    monkeypatch.setattr(ProductService, "fetch_products_page_by_category", service_mock)

    response = client.get(
        "/api/v1/fetch-products",
        params={"category": "Accessories", "pageNumber": 2},
    )

    assert response.status_code == 200
    assert response.json() == {
        "items": [
            FetchProductResponse(
                **product_data(),
                in_stock=False,
                out_of_stock=True,
            ).model_dump(by_alias=True)
        ],
        "pageNumber": 2,
    }


def test_endpoint_uses_generic_error_for_unknown_category(monkeypatch, client):
    service_mock = Mock(side_effect=CategoryNotFoundError)
    monkeypatch.setattr(ProductService, "fetch_products_page_by_category", service_mock)

    response = client.get(
        "/api/v1/fetch-products",
        params={"category": "private-category-name", "pageNumber": 1},
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Unable to fetch products"}
    assert "private-category-name" not in response.text


def test_service_calls_database_with_category_and_page_offset(monkeypatch):
    session = Mock()
    monkeypatch.setattr(DatabaseService, "category_exists", Mock(return_value=True))
    fetch_mock = Mock(return_value=[product_data()])
    monkeypatch.setattr(DatabaseService, "fetch_products_by_category", fetch_mock)

    response = ProductService.fetch_products_page_by_category(session, "Accessories", 3)

    fetch_mock.assert_called_once_with(
        session,
        "Accessories",
        offset=(3 - 1) * PRODUCTS_PER_PAGE,
        limit=PRODUCTS_PER_PAGE,
    )
    assert response.page_number == 3
    assert response.items[0].in_stock is False
    assert response.items[0].out_of_stock is True
    assert response.items[0].image == "/images/test.webp"
    assert response.items[0].gallery == ["/images/test.webp"]


def test_service_does_not_query_products_for_missing_category(monkeypatch):
    session = Mock()
    monkeypatch.setattr(DatabaseService, "category_exists", Mock(return_value=False))
    fetch_mock = Mock()
    monkeypatch.setattr(DatabaseService, "fetch_products_by_category", fetch_mock)

    with pytest.raises(CategoryNotFoundError):
        ProductService.fetch_products_page_by_category(session, "Unknown", 1)

    fetch_mock.assert_not_called()


def test_service_returns_no_items_schema_for_empty_page(monkeypatch):
    session = Mock()
    monkeypatch.setattr(DatabaseService, "category_exists", Mock(return_value=True))
    monkeypatch.setattr(DatabaseService, "fetch_products_by_category", Mock(return_value=[]))

    response = ProductService.fetch_products_page_by_category(session, "Accessories", 4)

    assert response.model_dump(by_alias=True) == {
        "status": "no_items_found",
        "message": "No items found",
        "pageNumber": 4,
    }


def test_seeded_category_endpoint_accepts_camel_case_catalog_records(seeded_client):
    categories = seeded_client.get("/api/v1/fetch-categories")
    assert categories.status_code == 200
    category_slug = categories.json()["items"][0]["slug"]

    response = seeded_client.get(
        "/api/v1/fetch-products",
        params={"category": category_slug, "pageNumber": 1},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["items"]
    product = payload["items"][0]
    assert product["inventoryByColor"]
    assert product["inStock"] is True
    assert product["outOfStock"] is False
