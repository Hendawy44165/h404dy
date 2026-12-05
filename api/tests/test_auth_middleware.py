"""Tests for the access-token enforcement middleware.

Exercises the path policy, token validation, and machine-readable
``X-Auth-Reason`` headers that the Next.js proxy uses to decide between a
silent refresh, a guest fallback, or passing the response to the frontend.
"""

from datetime import UTC, datetime, timedelta

import jwt
from fastapi.testclient import TestClient

from api.app.config import get_jwt_algorithm, get_jwt_secret
from api.app.database.entities import User
from api.app.services.security import create_access_token, create_refresh_token


def _create_user(
    session_factory,
    *,
    account_type: str = "guest",
    role: str = "customer",
    email: str | None = None,
) -> int:
    """Insert a user and return its id.

    Args:
        session_factory: The isolated session factory fixture.
        account_type: Either ``"guest"`` or ``"registered"``.
        role: The user's role.
        email: Optional email for registered users.

    Returns:
        The persisted user id.
    """

    with session_factory() as session:
        user = User(account_type=account_type, role=role, email=email)
        session.add(user)
        session.flush()
        user_id = user.id
        session.commit()
    return user_id


def _set_access_cookie(client: TestClient, token: str) -> None:
    """Attach an access token to the test client's cookie jar.

    Args:
        client: The test client.
        token: The encoded access token.
    """

    client.cookies.set("access_token", token)


def _set_csrf(client: TestClient) -> dict[str, str]:
    """Attach a CSRF cookie and return the matching request header.

    Args:
        client: The test client.

    Returns:
        A header mapping containing ``X-CSRF-Token``.
    """

    value = "csrf-test-value"
    client.cookies.set("csrf_token", value)
    return {"X-CSRF-Token": value}


def test_protected_route_without_token_is_blocked(client):
    """Reject a cart request with no token before the handler runs."""

    response = client.get("/api/v1/cart")

    assert response.status_code == 401
    assert response.json()["detail"] == "Authentication required"
    assert response.headers["X-Auth-Reason"] == "AUTH_REQUIRED"
    assert response.headers["Cache-Control"] == "no-store"


def test_malformed_access_token_is_blocked(client):
    """Reject a protected request carrying a malformed token."""

    _set_access_cookie(client, "not-a-jwt")

    response = client.get("/api/v1/orders")

    assert response.status_code == 401
    assert response.headers["X-Auth-Reason"] == "AUTH_REQUIRED"


def test_refresh_token_cannot_be_used_as_an_access_token(client, session_factory):
    """Reject a refresh-type token on an access-token-protected route."""

    user_id = _create_user(session_factory)
    refresh_token, _, _ = create_refresh_token(user_id)
    _set_access_cookie(client, refresh_token)

    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.headers["X-Auth-Reason"] == "AUTH_REQUIRED"


def test_expired_access_token_is_blocked(client, session_factory):
    """Reject an otherwise valid but expired access token."""

    user_id = _create_user(session_factory)
    now = datetime.now(UTC)
    expired = jwt.encode(
        {
            "sub": str(user_id),
            "role": "customer",
            "account_type": "guest",
            "type": "access",
            "iat": int((now - timedelta(hours=2)).timestamp()),
            "exp": int((now - timedelta(hours=1)).timestamp()),
        },
        get_jwt_secret(),
        algorithm=get_jwt_algorithm(),
    )
    _set_access_cookie(client, expired)

    response = client.get("/api/v1/cart")

    assert response.status_code == 401
    assert response.headers["X-Auth-Reason"] == "AUTH_REQUIRED"


def test_token_for_missing_user_passes_middleware_but_fails_identity_check(client):
    """Allow a structurally valid token through, then reject the missing user."""

    _set_access_cookie(client, create_access_token(999_999, role="customer", account_type="guest"))

    response = client.get("/api/v1/cart")

    assert response.status_code == 401
    assert response.headers["X-Auth-Reason"] == "AUTH_REQUIRED"


def test_guest_may_use_cart_and_orders(client, session_factory):
    """Allow a guest token on cart and order routes."""

    user_id = _create_user(session_factory)
    _set_access_cookie(client, create_access_token(user_id, role="customer", account_type="guest"))

    cart = client.get("/api/v1/cart")
    orders = client.get("/api/v1/orders")

    assert cart.status_code == 200
    assert orders.status_code == 200
    assert orders.json() == []


def test_guest_is_rejected_from_checkout(client, session_factory):
    """Reject a guest from the registered-only checkout route."""

    user_id = _create_user(session_factory)
    _set_access_cookie(client, create_access_token(user_id, role="customer", account_type="guest"))

    response = client.post("/api/v1/checkout", json={})

    assert response.status_code == 401
    assert response.json()["detail"] == "Registered account required"
    assert response.headers["X-Auth-Reason"] == "REGISTERED_REQUIRED"


def test_registered_account_passes_checkout_middleware(client, session_factory):
    """Let a registered token reach the checkout handler."""

    user_id = _create_user(session_factory, account_type="registered", email="registered@example.com")
    _set_access_cookie(client, create_access_token(user_id, role="customer", account_type="registered"))
    headers = _set_csrf(client)

    response = client.post(
        "/api/v1/checkout",
        json={
            "delivery": {
                "fullName": "Registered Tester",
                "phone": "01012345678",
                "governorate": "القاهرة",
                "address": "Test address",
                "notes": "",
            },
            "paymentMethod": "cod",
        },
        headers=headers,
    )

    # The middleware allowed the request; checkout then rejects the empty cart.
    assert response.status_code == 400
    assert response.headers.get("X-Auth-Reason") is None


def test_customer_is_rejected_from_admin_route(client, session_factory):
    """Reject a customer token from an admin-only route with 403."""

    user_id = _create_user(
        session_factory,
        account_type="registered",
        role="customer",
        email="customer@example.com",
    )
    _set_access_cookie(
        client,
        create_access_token(user_id, role="customer", account_type="registered"),
    )

    response = client.get("/api/v1/auth/admin/check")

    assert response.status_code == 403
    assert response.headers["X-Auth-Reason"] == "ADMIN_REQUIRED"


def test_admin_passes_admin_route(client, session_factory):
    """Allow an admin token through the admin-only route."""

    user_id = _create_user(
        session_factory,
        account_type="registered",
        role="admin",
        email="admin@example.com",
    )
    _set_access_cookie(
        client,
        create_access_token(user_id, role="admin", account_type="registered"),
    )

    response = client.get("/api/v1/auth/admin/check")

    assert response.status_code == 200


def test_public_catalog_is_not_blocked(client):
    """Leave public catalog requests untouched by the auth guard."""

    response = client.get("/api/v1/products")

    assert response.status_code == 200
    assert response.headers.get("X-Auth-Reason") is None


def test_auth_mutation_is_not_blocked_by_the_guard(client):
    """Do not turn a CSRF failure on login into a token failure."""

    response = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "Password123!"},
    )

    assert response.status_code == 403
    assert response.headers.get("X-Auth-Reason") != "AUTH_REQUIRED"


def test_options_requests_bypass_the_guard(client):
    """Allow CORS preflight requests to reach the router."""

    response = client.options("/api/v1/cart")

    assert response.status_code != 401
    assert response.headers.get("X-Auth-Reason") is None
