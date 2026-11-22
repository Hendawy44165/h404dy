from fastapi.testclient import TestClient
from sqlalchemy import select

from api.app.main import app
from api.app.models.entities import Color, Inventory, Product, ProductVariant


def _available_variant(product: dict) -> tuple[str, str]:
    for color, sizes in product["inventoryByColor"].items():
        for size, quantity in sizes.items():
            if quantity >= 2:
                return color, size
    raise AssertionError("Seed must include a variant with at least two units")


def test_catalog_cart_checkout_and_order_persist_in_the_database(seeded_client):
    catalog = seeded_client.get("/api/v1/products", params={"limit": 8})
    assert catalog.status_code == 200
    product = next(item for item in catalog.json()["items"] if item["inStock"])

    detail = seeded_client.get(f"/api/v1/products/{product['slug']}")
    assert detail.status_code == 200
    color, size = _available_variant(detail.json())
    added = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": detail.json()["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
    )
    assert added.status_code == 200
    line = added.json()["items"][0]
    assert added.json()["totalItems"] == 1

    updated = seeded_client.patch(
        f"/api/v1/cart/items/{line['itemKey']}",
        json={"quantity": 2},
    )
    assert updated.status_code == 200
    assert updated.json()["subtotal"] == line["unitPrice"] * 2

    with TestClient(app) as restarted_client:
        restarted_client.cookies.update(seeded_client.cookies)
        persisted_cart = restarted_client.get("/api/v1/cart")
    assert persisted_cart.status_code == 200
    assert persisted_cart.json()["totalItems"] == 2

    checkout_input = {
        "delivery": {
            "fullName": "Integration Test",
            "phone": "01012345678",
            "governorate": "القاهرة",
            "address": "عنوان اختبار التكامل",
            "notes": "",
        },
        "paymentMethod": "cod",
    }
    checkout = seeded_client.post(
        "/api/v1/checkout",
        json=checkout_input,
        headers={"Idempotency-Key": "storefront-test-retry-key"},
    )
    assert checkout.status_code == 200
    order = checkout.json()
    assert order["status"] == "confirmed"
    assert order["total"] == line["unitPrice"] * 2
    replay = seeded_client.post(
        "/api/v1/checkout",
        json=checkout_input,
        headers={"Idempotency-Key": "storefront-test-retry-key"},
    )
    assert replay.status_code == 200
    assert replay.json()["id"] == order["id"]

    status = seeded_client.get(f"/api/v1/orders/{order['id']}")
    assert status.status_code == 200
    assert status.json()["id"] == order["id"]
    history = seeded_client.get("/api/v1/orders")
    assert history.status_code == 200
    assert [item["id"] for item in history.json()] == [order["id"]]
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 0


def test_cart_rejects_an_out_of_stock_variant_without_adding_it(seeded_client):
    listing = seeded_client.get("/api/v1/products", params={"limit": 24}).json()
    product = next(
        item
        for item in listing["items"]
        if any(quantity == 0 for sizes in item["inventoryByColor"].values() for quantity in sizes.values())
    )
    color, sizes = next(
        (color, sizes)
        for color, sizes in product["inventoryByColor"].items()
        if any(quantity == 0 for quantity in sizes.values())
    )
    size = next(size for size, quantity in sizes.items() if quantity == 0)
    response = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
    )
    assert response.status_code == 409
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 0


def test_catalog_search_variant_filters_and_price_sort_use_database_values(seeded_client):
    search = seeded_client.get(
        "/api/v1/products",
        params={"q": "hoodie", "sort": "price-asc", "limit": 24},
    )
    assert search.status_code == 200
    assert [item["id"] for item in search.json()["items"]] == ["series-04-hoodie"]

    unavailable_variant = seeded_client.get(
        "/api/v1/products",
        params={
            "q": "hoodie",
            "size": "XL",
            "colorName": "Bone",
            "inStock": "true",
            "limit": 24,
        },
    )
    assert unavailable_variant.status_code == 200
    assert unavailable_variant.json()["items"] == []

    all_products = seeded_client.get(
        "/api/v1/products",
        params={"sort": "price-asc", "limit": 24},
    ).json()["items"]
    assert [item["price"] for item in all_products] == sorted(
        item["price"] for item in all_products
    )


def test_checkout_uses_current_database_price_and_revalidates_inventory(
    seeded_client,
    session_factory,
):
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    color, size = _available_variant(product)
    added = seeded_client.post(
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

    with session_factory() as session:
        variant = session.scalar(
            select(ProductVariant)
            .join(Product)
            .join(Color)
            .where(
                Product.catalog_key == product["id"],
                Color.name == color,
                ProductVariant.size == size,
            )
        )
        assert variant is not None
        variant.price = original_price + 125
        session.commit()

    checkout_payload = {
        "delivery": {
            "fullName": "Integration Test",
            "phone": "01012345678",
            "governorate": "القاهرة",
            "address": "عنوان اختبار التكامل",
            "notes": "",
        },
        "paymentMethod": "cod",
    }
    checkout = seeded_client.post("/api/v1/checkout", json=checkout_payload)
    assert checkout.status_code == 200
    assert checkout.json()["total"] == original_price + 125

    next_product = seeded_client.get(
        f"/api/v1/products/{product['slug']}"
    ).json()
    next_color, next_size = _available_variant(next_product)
    added_again = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": next_color,
            "size": next_size,
            "quantity": 1,
        },
    )
    assert added_again.status_code == 200
    with session_factory() as session:
        next_variant = session.scalar(
            select(ProductVariant)
            .join(Product)
            .join(Color)
            .where(
                Product.catalog_key == product["id"],
                ProductVariant.size == next_size,
                Color.name == next_color,
            )
        )
        assert next_variant is not None
        inventory = session.get(Inventory, next_variant.id)
        assert inventory is not None
        inventory.quantity_on_hand = 0
        session.commit()

    unavailable_checkout = seeded_client.post("/api/v1/checkout", json=checkout_payload)
    assert unavailable_checkout.status_code == 409
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 1


def test_paymob_checkout_is_explicitly_unavailable_and_keeps_cart(seeded_client):
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    color, size = _available_variant(product)
    added = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
    )
    assert added.status_code == 200
    checkout = seeded_client.post(
        "/api/v1/checkout",
        json={
            "delivery": {
                "fullName": "Integration Test",
                "phone": "01012345678",
                "governorate": "القاهرة",
                "address": "عنوان اختبار التكامل",
                "notes": "",
            },
            "paymentMethod": "paymob",
        },
    )
    assert checkout.status_code == 503
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 1


def test_orders_are_only_visible_to_their_guest_session(seeded_client):
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    color, size = _available_variant(product)
    added = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
    )
    assert added.status_code == 200
    order = seeded_client.post(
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
    ).json()

    with TestClient(app) as another_client:
        assert another_client.get(f"/api/v1/orders/{order['id']}").status_code == 404


def test_cart_quantity_update_and_remove_are_persisted(seeded_client):
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    color, size = _available_variant(product)
    added = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
    )
    assert added.status_code == 200
    item_key = added.json()["items"][0]["itemKey"]

    updated = seeded_client.patch(
        f"/api/v1/cart/items/{item_key}",
        json={"quantity": 2},
    )
    assert updated.status_code == 200
    assert updated.json()["totalItems"] == 2

    removed = seeded_client.delete(f"/api/v1/cart/items/{item_key}")
    assert removed.status_code == 200
    assert removed.json() == {"items": [], "totalItems": 0, "subtotal": 0}
    assert seeded_client.get("/api/v1/cart").json()["items"] == []
