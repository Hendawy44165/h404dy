from copy import deepcopy

import pytest
from fastapi.testclient import TestClient

from api.app.main import app
from api.app.router import storefront
from api.app.services.database import DatabaseService


@pytest.fixture(autouse=True)
def reset_storefront_state():
    storefront.carts.clear()
    storefront.orders.clear()
    yield
    storefront.carts.clear()
    storefront.orders.clear()


def test_catalog_cart_checkout_and_order_status_share_the_api_contract():
    with TestClient(app) as client:
        catalog = client.get("/api/v1/products", params={"limit": 8})
        assert catalog.status_code == 200
        product = next(
            item for item in catalog.json()["items"]
            if any(quantity >= 2 for sizes in item["inventoryByColor"].values() for quantity in sizes.values())
        )
        detail = client.get(f"/api/v1/products/{product['slug']}")
        assert detail.status_code == 200
        selected_color, sizes = next(
            (color, sizes) for color, sizes in detail.json()["inventoryByColor"].items()
            if any(quantity >= 2 for quantity in sizes.values())
        )
        selected_size = next(size for size, quantity in sizes.items() if quantity >= 2)

        added = client.post(
            "/api/v1/cart/items",
            json={
                "productId": detail.json()["id"],
                "colorName": selected_color,
                "size": selected_size,
                "quantity": 1,
            },
        )
        assert added.status_code == 200
        assert added.json()["totalItems"] == 1

        reloaded = client.get("/api/v1/cart")
        assert reloaded.status_code == 200
        assert reloaded.json()["totalItems"] == 1
        line = reloaded.json()["items"][0]

        updated = client.patch(
            f"/api/v1/cart/items/{line['itemKey']}",
            json={"quantity": 2},
        )
        assert updated.status_code == 200
        assert updated.json()["subtotal"] == line["unitPrice"] * 2

        checkout = client.post(
            "/api/v1/checkout",
            json={
                "delivery": {
                    "fullName": "Integration Test",
                    "phone": "01012345678",
                    "governorate": "القاهرة",
                    "address": "عنوان اختبار التكامل",
                    "notes": "",
                },
                "paymentMethod": "cod",
            },
        )
        assert checkout.status_code == 200
        order = checkout.json()
        assert order["status"] == "confirmed"
        assert order["total"] == line["unitPrice"] * 2

        status = client.get(f"/api/v1/orders/{order['id']}")
        assert status.status_code == 200
        assert status.json()["id"] == order["id"]
        assert client.get("/api/v1/cart").json()["totalItems"] == 0


def test_cart_rejects_an_out_of_stock_variant_without_adding_it():
    with TestClient(app) as client:
        listing = client.get("/api/v1/products", params={"limit": 8}).json()
        product = next(
            item for item in listing["items"]
            if any(quantity == 0 for sizes in item["inventoryByColor"].values() for quantity in sizes.values())
        )
        color, sizes = next(
            (color, sizes) for color, sizes in product["inventoryByColor"].items()
            if any(quantity == 0 for quantity in sizes.values())
        )
        size = next(size for size, quantity in sizes.items() if quantity == 0)
        response = client.post(
            "/api/v1/cart/items",
            json={
                "productId": product["id"],
                "colorName": color,
                "size": size,
                "quantity": 1,
            },
        )
        assert response.status_code == 409
        assert client.get("/api/v1/cart").json()["totalItems"] == 0



def test_checkout_revalidates_current_stock_and_price(monkeypatch):
    original_lookup = DatabaseService.fetch_product_by_id

    with TestClient(app) as client:
        catalog = client.get("/api/v1/products", params={"limit": 8}).json()
        product = next(
            item for item in catalog["items"]
            if any(quantity > 0 for sizes in item["inventoryByColor"].values() for quantity in sizes.values())
        )
        color, sizes = next(
            (color, sizes) for color, sizes in product["inventoryByColor"].items()
            if any(quantity > 0 for quantity in sizes.values())
        )
        size = next(size for size, quantity in sizes.items() if quantity > 0)
        added = client.post(
            "/api/v1/cart/items",
            json={
                "productId": product["id"],
                "colorName": color,
                "size": size,
                "quantity": 1,
            },
        )
        assert added.status_code == 200
        original_price = added.json()["items"][0]["unitPrice"]

        updated_product = deepcopy(original_lookup(product["id"]))
        updated_product["price"] = original_price + 125
        monkeypatch.setattr(
            DatabaseService,
            "fetch_product_by_id",
            staticmethod(lambda product_id: updated_product if product_id == product["id"] else original_lookup(product_id)),
        )

        checkout = client.post(
            "/api/v1/checkout",
            json={
                "delivery": {
                    "fullName": "Integration Test",
                    "phone": "01012345678",
                    "governorate": "القاهرة",
                    "address": "عنوان اختبار التكامل",
                    "notes": "",
                },
                "paymentMethod": "cod",
            },
        )

        assert checkout.status_code == 200
        assert checkout.json()["total"] == original_price + 125

        added_again = client.post(
            "/api/v1/cart/items",
            json={
                "productId": product["id"],
                "colorName": color,
                "size": size,
                "quantity": 1,
            },
        )
        assert added_again.status_code == 200
        updated_product["inventoryByColor"][color][size] = 0
        unavailable_checkout = client.post(
            "/api/v1/checkout",
            json={
                "delivery": {
                    "fullName": "Integration Test",
                    "phone": "01012345678",
                    "governorate": "القاهرة",
                    "address": "عنوان اختبار التكامل",
                    "notes": "",
                },
                "paymentMethod": "cod",
            },
        )
        assert unavailable_checkout.status_code == 409
