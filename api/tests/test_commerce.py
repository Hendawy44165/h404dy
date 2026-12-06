"""End-to-end commerce tests using the seeded in-memory catalog.

Covers cart authentication and CSRF requirements, adding and updating items,
catalog search and filtering, registration-preserved carts, checkout price and
inventory revalidation, idempotent checkout, order visibility, and the
explicitly unavailable Paymob flow.
"""

from fastapi.testclient import TestClient
from sqlalchemy import select

from api.app.main import app
from api.app.database.entities import Color, Inventory, Product, ProductVariant


def _available_variant(product: dict) -> tuple[str, str]:
    """Return a color and size pair with at least two units in stock.

    Args:
        product: A product payload containing ``inventoryByColor``.

    Returns:
        A ``(color, size)`` tuple for a variant with quantity >= 2.

    Raises:
        AssertionError: If no seeded variant has at least two units.
    """
    for color, sizes in product["inventoryByColor"].items():
        for size, quantity in sizes.items():
            if quantity >= 2:
                return color, size
    raise AssertionError("Seed must include a variant with at least two units")


def _csrf(client: TestClient) -> dict[str, str]:
    """Build the CSRF header from the client's current CSRF cookie.

    Args:
        client: The test client holding the session cookies.

    Returns:
        A header dict containing ``X-CSRF-Token``.
    """
    token = client.cookies.get("csrf_token")
    assert token, "Expected a CSRF cookie"
    return {"X-CSRF-Token": token}


def _start_guest(client: TestClient) -> dict:
    """Initialize a guest session and return its response payload.

    Args:
        client: The test client used to call the guest endpoint.

    Returns:
        The decoded JSON body of the guest session response.
    """
    response = client.post("/api/v1/auth/guest")
    assert response.status_code == 200
    return response.json()


def _register(client: TestClient) -> dict:
    """Register the fixed integration test user with a valid CSRF header.

    Args:
        client: The test client used to call the register endpoint.

    Returns:
        The decoded JSON body of the registration response.
    """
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
    """Add one unit of an available variant to the client's cart.

    Args:
        client: The authenticated test client.
        product: Product payload used to choose a variant and id.

    Returns:
        The decoded JSON body of the cart response.
    """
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
    """Build a valid cash-on-delivery checkout payload.

    Returns:
        A checkout request body with Egyptian delivery details and ``cod``
        payment method.
    """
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
    """Reject cart and order access when no authenticated session exists.

    Asserts both endpoints return 401 without a guest or registered session.
    """
    assert seeded_client.get("/api/v1/cart").status_code == 401
    assert seeded_client.get("/api/v1/orders").status_code == 401


def test_guest_can_build_a_cart_but_cannot_checkout(seeded_client):
    """Allow guests to add items but block checkout until they register.

    Asserts the cart retains the item after a 401 checkout attempt.
    """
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
    """Reject cart item additions that omit the CSRF header.

    Starts a guest and posts an item without the header, asserting 403.
    """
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
    """Exercise the full catalog-to-order flow and verify persistence across restarts.

    Adds a product, updates quantity, confirms the cart survives an app
    restart, registers, checks out with an idempotency key, verifies replay
    returns the same order, then checks order history and an emptied cart.
    """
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
    """Reject adding a zero-inventory variant and leave the cart unchanged.

    Finds a seeded variant with quantity zero, posts it, and asserts 409 with
    the cart still empty.
    """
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
    """Verify keyword search, variant filters, and price sorting use database values.

    Asserts the hoodie search returns the expected catalog key, an unavailable
    size/color filter yields no items, and price-ascending order is respected.
    """
    search = seeded_client.get(
        "/api/v1/products",
        params={"q": "Iconic", "sort": "price-asc", "limit": 24},
    )
    assert search.status_code == 200
    assert [item["id"] for item in search.json()["items"]] == ["h404dy-iconic-hoodie"]

    unavailable_variant = seeded_client.get(
        "/api/v1/products",
        params={
            "q": "Dark Navy",
            "size": "XL",
            "colorName": "Stone Navy",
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
    """Charge the current database price and revalidate inventory at checkout.

    Raises a variant's price after it is carted and asserts checkout uses the
    new price; then zeroes another variant's inventory and asserts checkout
    returns 409 while the cart keeps the item.

    Args:
        seeded_client: Seeded test client.
        session_factory: Session factory used to mutate prices and inventory.
    """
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
        variant.original_price = variant.price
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
    """Return 503 for the unsupported Paymob payment method without clearing the cart.

    Registers, adds an item, requests checkout with ``paymob``, and asserts 503
    with the cart item still present.
    """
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
    """Hide another account's order and order list from a different guest.

    Checks out an order for one account, then asserts a separate guest gets 404
    for that order id and an empty order history.
    """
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
    """Persist cart quantity updates and removals.

    Adds an item, patches its quantity to two, deletes it, and asserts the
    cart totals and empty item list afterward.
    """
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
