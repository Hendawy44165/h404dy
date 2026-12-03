from fastapi.testclient import TestClient
from sqlalchemy import select

from api.app.main import app
from api.app.database.entities import Color, Inventory, Product, ProductVariant


def _available_variant(product: dict) -> tuple[str, str]:
    for color, sizes in product["inventoryByColor"].items():
        for size, quantity in sizes.items():
            if quantity >= 2:
                return color, size
    raise AssertionError("Seed must include a variant with at least two units")


def _csrf(client: TestClient) -> dict[str, str]:
    token = client.cookies.get("csrf_token")
    assert token, "Expected a CSRF cookie"
    return {"X-CSRF-Token": token}


def _start_guest(client: TestClient) -> dict:
    response = client.post("/api/v1/auth/guest")
    assert response.status_code == 200
    return response.json()


def _register(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "integration@example.com",
            "password": "Password123!",
            "fullName": "Integration Test",
        },
        headers=_csrf(client),
    )
    assert response.status_code == 200
    return response.json()


def _add_product(client: TestClient, product: dict) -> dict:
    color, size = _available_variant(product)
    response = client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
        headers=_csrf(client),
    )
    assert response.status_code == 200
    return response.json()


def _checkout_payload() -> dict:
    return {
        "delivery": {
            "fullName": "Integration Test",
            "phone": "01012345678",
            "governorate": "القاهرة",
            "address": "عنوان اختبار التكامل",
            "notes": "",
        },
        "paymentMethod": "cod",
    }


def test_cart_requires_an_authenticated_session(seeded_client):
    assert seeded_client.get("/api/v1/cart").status_code == 401
    assert seeded_client.get("/api/v1/orders").status_code == 401


def test_guest_can_build_a_cart_but_cannot_checkout(seeded_client):
    _start_guest(seeded_client)
    product = seeded_client.get("/api/v1/products", params={"limit": 8}).json()["items"][0]
    cart = _add_product(seeded_client, product)
    assert cart["totalItems"] == 1

    checkout = seeded_client.post(
        "/api/v1/checkout",
        json=_checkout_payload(),
        headers=_csrf(seeded_client),
    )
    assert checkout.status_code == 401
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 1


def test_cart_mutations_require_csrf(seeded_client):
    _start_guest(seeded_client)
    product = seeded_client.get("/api/v1/products", params={"limit": 8}).json()["items"][0]
    color, size = _available_variant(product)
    response = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
    )
    assert response.status_code == 403


def test_catalog_cart_registration_checkout_and_orders_persist(seeded_client):
    guest = _start_guest(seeded_client)
    assert guest["user"]["accountType"] == "guest"

    catalog = seeded_client.get("/api/v1/products", params={"limit": 8})
    assert catalog.status_code == 200
    product = next(item for item in catalog.json()["items"] if item["inStock"])

    detail = seeded_client.get(f"/api/v1/products/{product['slug']}")
    assert detail.status_code == 200
    added = _add_product(seeded_client, detail.json())
    line = added["items"][0]
    assert added["totalItems"] == 1

    updated = seeded_client.patch(
        f"/api/v1/cart/items/{line['itemKey']}",
        json={"quantity": 2},
        headers=_csrf(seeded_client),
    )
    assert updated.status_code == 200
    assert updated.json()["subtotal"] == line["unitPrice"] * 2

    with TestClient(app) as restarted_client:
        restarted_client.cookies.update(seeded_client.cookies)
        persisted_cart = restarted_client.get("/api/v1/cart")
    assert persisted_cart.status_code == 200
    assert persisted_cart.json()["totalItems"] == 2

    registered = _register(seeded_client)
    assert registered["user"]["accountType"] == "registered"
    assert registered["cart"]["totalItems"] == 2

    checkout = seeded_client.post(
        "/api/v1/checkout",
        json=_checkout_payload(),
        headers={**_csrf(seeded_client), "Idempotency-Key": "commerce-test-retry-key"},
    )
    assert checkout.status_code == 200
    order = checkout.json()
    assert order["status"] == "confirmed"
    assert order["total"] == line["unitPrice"] * 2
    replay = seeded_client.post(
        "/api/v1/checkout",
        json=_checkout_payload(),
        headers={**_csrf(seeded_client), "Idempotency-Key": "commerce-test-retry-key"},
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
    _start_guest(seeded_client)
    listing = seeded_client.get("/api/v1/products", params={"limit": 24}).json()
    product = next(item for item in listing["items"] if any(quantity == 0 for sizes in item["inventoryByColor"].values() for quantity in sizes.values()))
    color, sizes = next((color, sizes) for color, sizes in product["inventoryByColor"].items() if any(quantity == 0 for quantity in sizes.values()))
    size = next(size for size, quantity in sizes.items() if quantity == 0)
    response = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": color,
            "size": size,
            "quantity": 1,
        },
        headers=_csrf(seeded_client),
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
    assert [item["price"] for item in all_products] == sorted(item["price"] for item in all_products)


def test_checkout_uses_current_database_price_and_revalidates_inventory(
    seeded_client,
    session_factory,
):
    _start_guest(seeded_client)
    _register(seeded_client)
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
        headers=_csrf(seeded_client),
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

    checkout = seeded_client.post(
        "/api/v1/checkout",
        json=_checkout_payload(),
        headers=_csrf(seeded_client),
    )
    assert checkout.status_code == 200
    assert checkout.json()["total"] == original_price + 125

    next_product = seeded_client.get(f"/api/v1/products/{product['slug']}").json()
    next_color, next_size = _available_variant(next_product)
    added_again = seeded_client.post(
        "/api/v1/cart/items",
        json={
            "productId": product["id"],
            "colorName": next_color,
            "size": next_size,
            "quantity": 1,
        },
        headers=_csrf(seeded_client),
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

    unavailable_checkout = seeded_client.post(
        "/api/v1/checkout",
        json=_checkout_payload(),
        headers=_csrf(seeded_client),
    )
    assert unavailable_checkout.status_code == 409
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 1


def test_paymob_checkout_is_explicitly_unavailable_and_keeps_cart(seeded_client):
    _start_guest(seeded_client)
    _register(seeded_client)
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    assert _add_product(seeded_client, product)["totalItems"] == 1
    payload = _checkout_payload()
    payload["paymentMethod"] = "paymob"
    checkout = seeded_client.post(
        "/api/v1/checkout",
        json=payload,
        headers=_csrf(seeded_client),
    )
    assert checkout.status_code == 503
    assert seeded_client.get("/api/v1/cart").json()["totalItems"] == 1


def test_orders_are_only_visible_to_their_account(seeded_client):
    _start_guest(seeded_client)
    _register(seeded_client)
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    assert _add_product(seeded_client, product)["totalItems"] == 1
    order = seeded_client.post(
        "/api/v1/checkout",
        json=_checkout_payload(),
        headers=_csrf(seeded_client),
    ).json()

    with TestClient(app) as another_client:
        another_client.post("/api/v1/auth/guest")
        assert another_client.get(f"/api/v1/orders/{order['id']}").status_code == 404
        assert another_client.get("/api/v1/orders").json() == []


def test_cart_quantity_update_and_remove_are_persisted(seeded_client):
    _start_guest(seeded_client)
    product = seeded_client.get("/api/v1/products", params={"limit": 24}).json()["items"][0]
    added = _add_product(seeded_client, product)
    item_key = added["items"][0]["itemKey"]

    updated = seeded_client.patch(
        f"/api/v1/cart/items/{item_key}",
        json={"quantity": 2},
        headers=_csrf(seeded_client),
    )
    assert updated.status_code == 200
    assert updated.json()["totalItems"] == 2

    removed = seeded_client.delete(
        f"/api/v1/cart/items/{item_key}",
        headers=_csrf(seeded_client),
    )
    assert removed.status_code == 200
    assert removed.json() == {"items": [], "totalItems": 0, "subtotal": 0}
    assert seeded_client.get("/api/v1/cart").json()["items"] == []
