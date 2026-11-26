import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from api.app.database.entities import Cart, CartItem, Order, ProductVariant, User
from api.app.services.security import hash_password, create_access_token


def test_guest_endpoint_creates_new_guest_when_no_cookies(client):
    response = client.post("/api/v1/auth/guest")
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Guest session initialized"
    assert data["user"]["accountType"] == "guest"
    assert data["user"]["role"] == "customer"
    assert data["user"]["id"] is not None

    # Check cookies are set
    assert "access_token" in response.cookies
    assert "refresh_token" in response.cookies
    assert "csrf_token" in response.cookies


def test_guest_endpoint_reuses_existing_guest_when_guest_cookies_sent(client):
    res1 = client.post("/api/v1/auth/guest")
    assert res1.status_code == 200
    guest_id_1 = res1.json()["user"]["id"]

    # Call again with the received cookies
    res2 = client.post("/api/v1/auth/guest")
    assert res2.status_code == 200
    guest_id_2 = res2.json()["user"]["id"]
    assert guest_id_1 == guest_id_2


def test_guest_endpoint_rejects_registered_user(client, session_factory):
    with session_factory() as session:
        reg_user = User(
            email="existing@example.com",
            password_hash=hash_password("password123"),
            account_type="registered",
            role="customer",
        )
        session.add(reg_user)
        session.commit()
        reg_id = reg_user.id

    token = create_access_token(reg_id, role="customer", account_type="registered")
    client.cookies.clear()
    client.cookies.set("access_token", token)
    response = client.post("/api/v1/auth/guest")
    assert response.status_code == 400
    assert "already authenticated" in response.json()["detail"].lower()


def test_register_without_csrf_fails(client):
    payload = {
        "email": "testuser@example.com",
        "password": "Password123!",
        "fullName": "Test User",
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 403
    assert "CSRF" in response.json()["detail"]


def test_register_converts_active_guest_in_place(seeded_client, session_factory):
    # Step 1: Initialize guest
    guest_res = seeded_client.post("/api/v1/auth/guest")
    guest_id = guest_res.json()["user"]["id"]
    csrf_token = guest_res.cookies.get("csrf_token")

    # Put an existing seeded variant into the guest's cart directly in DB
    with session_factory() as session:
        cart = session.scalar(select(Cart).where(Cart.user_id == guest_id))
        variant = session.scalar(select(ProductVariant))
        assert variant is not None
        cart_item = CartItem(cart_id=cart.id, variant_id=variant.id, quantity=2)
        session.add(cart_item)
        session.commit()

    # Step 2: Register
    register_payload = {
        "email": "converted@example.com",
        "password": "StrongPassword123!",
        "fullName": "Converted User",
        "phone": "+201000000000",
    }
    reg_res = seeded_client.post(
        "/api/v1/auth/register",
        json=register_payload,
        headers={"X-CSRF-Token": csrf_token},
    )
    assert reg_res.status_code == 200
    user_data = reg_res.json()["user"]
    assert user_data["id"] == guest_id
    assert user_data["accountType"] == "registered"
    assert user_data["email"] == "converted@example.com"
    assert user_data["fullName"] == "Converted User"

    # Verify cart retained the items
    cart_data = reg_res.json()["cart"]
    assert cart_data["userId"] == guest_id
    assert cart_data["totalItems"] == 2


def test_login_and_cart_merge(seeded_client, session_factory):
    # Retrieve two variants from seeded catalog
    with session_factory() as session:
        variants = session.scalars(select(ProductVariant).limit(2)).all()
        assert len(variants) >= 2
        v1_id, v2_id = variants[0].id, variants[1].id

        reg_user = User(
            email="shopper@example.com",
            password_hash=hash_password("ValidPassword123!"),
            account_type="registered",
            role="customer",
        )
        session.add(reg_user)
        session.flush()
        reg_id = reg_user.id

        reg_cart = Cart(user_id=reg_id)
        session.add(reg_cart)
        session.flush()

        # Registered user has 1 of v1
        session.add(CartItem(cart_id=reg_cart.id, variant_id=v1_id, quantity=1))
        session.commit()

    # Now create guest session
    seeded_client.cookies.clear()
    guest_res = seeded_client.post("/api/v1/auth/guest")
    guest_id = guest_res.json()["user"]["id"]
    csrf_token = guest_res.cookies.get("csrf_token")

    # Add 2 of v1 and 3 of v2 to guest cart
    with session_factory() as session:
        guest_cart = session.scalar(select(Cart).where(Cart.user_id == guest_id))
        session.add_all([
            CartItem(cart_id=guest_cart.id, variant_id=v1_id, quantity=2),
            CartItem(cart_id=guest_cart.id, variant_id=v2_id, quantity=3),
        ])
        session.commit()

    # Login as registered user
    login_res = seeded_client.post(
        "/api/v1/auth/login",
        json={"email": "shopper@example.com", "password": "ValidPassword123!"},
        headers={"X-CSRF-Token": csrf_token},
    )
    assert login_res.status_code == 200
    data = login_res.json()
    assert data["user"]["id"] == reg_id
    assert data["user"]["accountType"] == "registered"

    # Verify merged cart quantities: v1 should be 1 + 2 = 3; v2 should be 3; total = 6
    cart_items = {item["variantId"]: item["quantity"] for item in data["cart"]["items"]}
    assert cart_items[v1_id] == 3
    assert cart_items[v2_id] == 3
    assert data["cart"]["totalItems"] == 6

    # Verify old guest user was retired/deleted
    with session_factory() as session:
        assert session.scalar(select(User).where(User.id == guest_id)) is None


def test_token_refresh_and_revocation(client, session_factory):
    guest_res = client.post("/api/v1/auth/guest")
    csrf_token = guest_res.cookies.get("csrf_token")
    refresh_token = guest_res.cookies.get("refresh_token")

    # Refresh tokens
    ref_res = client.post(
        "/api/v1/auth/refresh",
        headers={"X-CSRF-Token": csrf_token},
    )
    assert ref_res.status_code == 200
    assert ref_res.json()["message"] == "Tokens refreshed successfully"

    new_csrf_token = ref_res.cookies.get("csrf_token")

    # Logout
    logout_res = client.post(
        "/api/v1/auth/logout",
        headers={"X-CSRF-Token": new_csrf_token},
    )
    assert logout_res.status_code == 200
    assert logout_res.json()["message"] == "Logged out successfully"

    # Logout cleared cookies including csrf_token, so supplying a bogus or previous CSRF token without matching cookie fails with 403 or 401 when refresh is missing
    # To test refresh token rejection after logout, provide a valid CSRF cookie & header pair with the old revoked refresh token
    client.cookies.set("refresh_token", refresh_token)
    client.cookies.set("csrf_token", new_csrf_token)
    fail_res = client.post(
        "/api/v1/auth/refresh",
        headers={"X-CSRF-Token": new_csrf_token},
    )
    assert fail_res.status_code == 401
    assert "revoked or expired" in fail_res.json()["detail"].lower()


def test_me_endpoint_returns_profile_cart_and_orders(client, session_factory):
    with session_factory() as session:
        user = User(
            email="orders_test@example.com",
            password_hash=hash_password("Password123!"),
            account_type="registered",
            role="customer",
            full_name="Orders Tester",
        )
        session.add(user)
        session.flush()
        user_id = user.id

        order = Order(
            user_id=user_id,
            order_number="H404DY-TEST-001",
            idempotency_key="idemp-001",
            payment_method="cod",
            customer_name="Orders Tester",
            customer_phone="+201234567890",
            shipping_address="Street 10",
            shipping_city="Cairo",
            subtotal=1200,
            shipping_fee=0,
            total=1200,
            status="confirmed",
        )
        session.add(order)
        session.commit()

    token = create_access_token(user_id, role="customer", account_type="registered")
    client.cookies.set("access_token", token)

    response = client.get("/api/v1/auth/me")
    assert response.status_code == 200
    data = response.json()
    assert data["user"]["email"] == "orders_test@example.com"
    assert len(data["orders"]) == 1
    assert data["orders"][0]["orderNumber"] == "H404DY-TEST-001"
    assert data["orders"][0]["totalAmount"] == "1200.00" or data["orders"][0]["totalAmount"] == 1200


def test_admin_check_authorization(client, session_factory):
    # Customer user
    with session_factory() as session:
        cust = User(
            email="cust@example.com",
            password_hash=hash_password("Password123!"),
            account_type="registered",
            role="customer",
        )
        admin = User(
            email="admin@example.com",
            password_hash=hash_password("Password123!"),
            account_type="registered",
            role="admin",
        )
        session.add_all([cust, admin])
        session.commit()
        cust_id, admin_id = cust.id, admin.id

    # Test customer access
    client.cookies.set("access_token", create_access_token(cust_id, "customer", "registered"))
    res_cust = client.get("/api/v1/auth/admin/check")
    assert res_cust.status_code == 403
    assert "Admin privileges required" in res_cust.json()["detail"]

    # Test admin access
    client.cookies.set("access_token", create_access_token(admin_id, "admin", "registered"))
    res_admin = client.get("/api/v1/auth/admin/check")
    assert res_admin.status_code == 200
    assert "Admin access verified" in res_admin.json()["message"]
