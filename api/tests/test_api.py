from fastapi.testclient import TestClient

from api.app.main import app


def test_fetch_products_endpoint_validates_required_pagination_parameters():
    with TestClient(app) as client:
        missing_category = client.get("/api/v1/fetch-products", params={"pageNumber": 1})
        invalid_page = client.get(
            "/api/v1/fetch-products",
            params={"category": "Accessories", "pageNumber": 0},
        )

    assert missing_category.status_code == 422
    assert invalid_page.status_code == 422
