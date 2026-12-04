"""Unmocked end-to-end integration tests for /api/v1/auth/* against real PostgreSQL.

Exercises the full authentication surface against a real database rather than
dependency-overridden SQLite: guest session lifecycle, registration and guest
conversion, login and cart merging, refresh-token rotation and revocation,
logout, profile retrieval, and admin access control. Each test seeds the
catalog and starts from cleared tables. Requires PostgreSQL (see the note
below) and is marked ``integration``.
"""

#! Spin up the DB with docker first

from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
import pytest
from dotenv import load_dotenv
from fastapi.testclient import TestClient
from sqlalchemy import select, text

from api.app.config import get_jwt_algorithm, get_jwt_secret
from api.app.database.database import get_engine, get_session_factory, initialize_schema
from api.app.database.entities import Base, Cart, CartItem, Order, ProductVariant, User, UserSession
from api.app.main import app
from api.app.seed import seed_catalog

pytestmark = pytest.mark.integration


def _clear_all_tables() -> None:
    """Truncate every schema table so each integration test starts and ends clean.

    Truncates in reverse metadata order with ``RESTART IDENTITY CASCADE`` so
    primary keys reset and foreign-key dependents are cleared together.
    """
    table_names = ", ".join(f'"{table.name}"' for table in reversed(Base.metadata.sorted_tables))
    with get_engine().begin() as conn:
        conn.execute(text(f"TRUNCATE TABLE {table_names} RESTART IDENTITY CASCADE"))


@pytest.fixture(scope="module", autouse=True)
def _load_integration_env():
    """Load integration environment settings and initialize the schema once per module.

    Loads the API ``.env`` file, enables demo seeding, clears cached engine and
    factory, and creates the schema before any test runs. Afterwards it clears
    all tables and disposes of the engine.

    Yields:
        None, after module-wide setup has completed.
    """
    env_path = Path(__file__).resolve().parents[1] / ".env"
    load_dotenv(env_path)
    os.environ.setdefault("ALLOW_DEMO_SEED", "1")
    get_engine.cache_clear()
    get_session_factory.cache_clear()
    initialize_schema()
    yield
    _clear_all_tables()
    get_engine().dispose()


@pytest.fixture
def pg_client():
    """Provide a real ``TestClient`` backed by seeded PostgreSQL.

    Clears every table, seeds the catalog, and yields a client against the
    real app (no dependency overrides). Tables are cleared again after the
    test so no state leaks between tests.

    Yields:
        A ``TestClient`` connected to the PostgreSQL instance.
    """
    _clear_all_tables()
    with get_session_factory()() as session:
        seed_catalog(session)

    with TestClient(app) as client:
        yield client

    _clear_all_tables()


def _make_expired_jwt(user_id: int, *, token_type: str, role: str = "customer", account_type: str = "guest") -> str:
    """Build a signed JWT that expired five minutes ago.

    Args:
        user_id: Subject user identifier encoded in ``sub``.
        token_type: Either ``"access"`` or ``"refresh"``; controls extra claims.
        role: Role claim added only for access tokens.
        account_type: Account-type claim added only for access tokens.

    Returns:
        An encoded JWT signed with the configured secret and algorithm.
    """
    now = datetime.now(UTC)
    payload: dict[str, object] = {
        "sub": str(user_id),
        "type": token_type,
        "iat": int((now - timedelta(hours=2)).timestamp()),
        "exp": int((now - timedelta(minutes=5)).timestamp()),
    }
    if token_type == "access":
        payload["role"] = role
        payload["account_type"] = account_type
    else:
        payload["jti"] = "expired-jti"
    return jwt.encode(payload, get_jwt_secret(), algorithm=get_jwt_algorithm())


def _set_cookie_headers(response) -> dict[str, str]:
    """Map cookie names to their raw ``Set-Cookie`` header strings.

    Args:
        response: An HTTP response carrying one or more ``Set-Cookie`` headers.

    Returns:
        A dict keyed by cookie name whose values are the full header strings.
    """
    return {header.split("=", 1)[0].strip(): header for header in response.headers.get_list("set-cookie")}


# ---------------------------------------------------------------------------
# 1. Guest session states (POST /api/v1/auth/guest)
# ---------------------------------------------------------------------------


def test_guest_creates_new_user_cart_session_and_cookies(pg_client: TestClient):
    """Create a guest user, empty cart, active session, and correctly scoped cookies.

    Asserts the response payload, cookie security attributes (HttpOnly on
    access/refresh but not CSRF), and the persisted user/session rows.
    """
    res = pg_client.post("/api/v1/auth/guest")
    assert res.status_code == 200
    body = res.json()
    assert body["message"] == "Guest session initialized"
    assert body["user"]["accountType"] == "guest"
    assert body["user"]["role"] == "customer"
    assert body["cart"]["userId"] == body["user"]["id"]
    assert body["cart"]["totalItems"] == 0

    cookies = _set_cookie_headers(res)
    assert "HttpOnly" in cookies["access_token"]
    assert "HttpOnly" in cookies["refresh_token"]
    assert "HttpOnly" not in cookies["csrf_token"]
    assert "Path=/" in cookies["access_token"]

    with get_session_factory()() as session:
        user = session.scalar(select(User).where(User.id == body["user"]["id"]))
        assert user is not None
        assert user.account_type == "guest"
        active_sessions = session.scalars(select(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))).all()
        assert len(active_sessions) == 1


def test_guest_reuses_existing_guest_with_valid_access_token(pg_client: TestClient):
    """Reuse the existing guest when a valid access token is presented.

    Calls the guest endpoint twice and asserts the guest id is stable and only
    one guest account exists in the database.
    """
    res1 = pg_client.post("/api/v1/auth/guest")
    assert res1.status_code == 200
    guest_id = res1.json()["user"]["id"]

    res2 = pg_client.post("/api/v1/auth/guest")
    assert res2.status_code == 200
    assert res2.json()["user"]["id"] == guest_id

    with get_session_factory()() as session:
        guest_count = len(session.scalars(select(User).where(User.account_type == "guest")).all())
        assert guest_count == 1


def test_guest_reuses_existing_guest_with_refresh_token_only(pg_client: TestClient):
    """Reuse the guest from a refresh token alone and issue a fresh access token.

    Clears all cookies except ``refresh_token``, calls the guest endpoint, and
    asserts the same guest id plus a new access token cookie.
    """
    res1 = pg_client.post("/api/v1/auth/guest")
    guest_id = res1.json()["user"]["id"]
    refresh_token = res1.cookies.get("refresh_token")

    pg_client.cookies.clear()
    pg_client.cookies.set("refresh_token", refresh_token)

    res2 = pg_client.post("/api/v1/auth/guest")
    assert res2.status_code == 200
    assert res2.json()["user"]["id"] == guest_id
    assert "access_token" in res2.cookies


def test_guest_falls_back_to_refresh_token_when_access_token_expired(pg_client: TestClient):
    """Fall back to the refresh token when the access token has expired.

    Seeds a guest cart item, replaces the access token with an expired JWT,
    and asserts the guest and cart contents are preserved.
    """
    res1 = pg_client.post("/api/v1/auth/guest")
    guest_id = res1.json()["user"]["id"]
    refresh_token = res1.cookies.get("refresh_token")

    # Add an item to the guest's cart to ensure cart continuity
    with get_session_factory()() as session:
        cart = session.scalar(select(Cart).where(Cart.user_id == guest_id))
        variant = session.scalar(select(ProductVariant))
        assert cart is not None and variant is not None
        session.add(CartItem(cart_id=cart.id, variant_id=variant.id, quantity=2))
        session.commit()

    expired_access = _make_expired_jwt(guest_id, token_type="access")
    pg_client.cookies.clear()
    pg_client.cookies.set("access_token", expired_access)
    pg_client.cookies.set("refresh_token", refresh_token)

    res2 = pg_client.post("/api/v1/auth/guest")
    assert res2.status_code == 200
    assert res2.json()["user"]["id"] == guest_id
    assert res2.json()["cart"]["totalItems"] == 2


def test_guest_creates_new_guest_when_refresh_token_is_revoked(pg_client: TestClient):
    """Create a fresh guest when the supplied refresh token was revoked by logout.

    Logs the original guest out, replays its refresh token, and asserts the
    endpoint returns a different guest id.
    """
    res1 = pg_client.post("/api/v1/auth/guest")
    guest_id_1 = res1.json()["user"]["id"]
    refresh_token_1 = res1.cookies.get("refresh_token")
    csrf_1 = res1.cookies.get("csrf_token")

    logout_res = pg_client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf_1})
    assert logout_res.status_code == 200

    pg_client.cookies.clear()
    pg_client.cookies.set("refresh_token", refresh_token_1)

    res2 = pg_client.post("/api/v1/auth/guest")
    assert res2.status_code == 200
    assert res2.json()["user"]["id"] != guest_id_1


def test_guest_rejects_authenticated_registered_user(pg_client: TestClient):
    """Reject guest initialization when the caller is an authenticated registered user.

    Registers a user, then calls the guest endpoint and asserts a 400 whose
    detail indicates the caller is already authenticated.
    """
    guest_res = pg_client.post("/api/v1/auth/guest")
    csrf = guest_res.cookies.get("csrf_token")
    reg_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "registered@example.com", "password": "StrongPassword123!"},
        headers={"X-CSRF-Token": csrf},
    )
    assert reg_res.status_code == 200

    res = pg_client.post("/api/v1/auth/guest")
    assert res.status_code == 400
    assert "already authenticated" in res.json()["detail"].lower()


# ---------------------------------------------------------------------------
# 2. Registration states (POST /api/v1/auth/register)
# ---------------------------------------------------------------------------


def test_register_requires_valid_csrf(pg_client: TestClient):
    """Reject registration when the CSRF token is missing.

    Asserts a 403 response whose detail references CSRF.
    """
    res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "nocsrf@example.com", "password": "StrongPassword123!"},
    )
    assert res.status_code == 403
    assert "csrf" in res.json()["detail"].lower()


def test_register_creates_new_user_without_guest_session(pg_client: TestClient):
    """Create a registered user from a CSRF-only pre-flight with no guest session.

    Asserts the normalized email, role, and full name, and verifies the stored
    password is an Argon2 hash rather than plaintext.
    """
    # Obtain a CSRF token from guest endpoint, then clear auth tokens to simulate CSRF-only pre-flight
    guest_res = pg_client.post("/api/v1/auth/guest")
    csrf = guest_res.cookies.get("csrf_token")
    pg_client.cookies.clear()
    pg_client.cookies.set("csrf_token", csrf)

    res = pg_client.post(
        "/api/v1/auth/register",
        json={
            "email": "  NewUser@Example.COM ",
            "password": "StrongPassword123!",
            "fullName": "New User",
            "phone": "+201001112223",
        },
        headers={"X-CSRF-Token": csrf},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["accountType"] == "registered"
    assert data["user"]["role"] == "customer"
    assert data["user"]["email"] == "newuser@example.com"
    assert data["user"]["fullName"] == "New User"

    with get_session_factory()() as session:
        db_user = session.scalar(select(User).where(User.id == data["user"]["id"]))
        assert db_user is not None
        assert db_user.password_hash is not None
        assert db_user.password_hash.startswith("$argon2")
        assert db_user.password_hash != "StrongPassword123!"


def test_register_converts_active_guest_and_preserves_cart(pg_client: TestClient):
    """Convert an active guest to a registered account without losing cart contents.

    Seeds three units in the guest cart, registers, and asserts the user id is
    unchanged and the cart still reports three items.
    """
    guest_res = pg_client.post("/api/v1/auth/guest")
    guest_id = guest_res.json()["user"]["id"]
    csrf = guest_res.cookies.get("csrf_token")

    with get_session_factory()() as session:
        cart = session.scalar(select(Cart).where(Cart.user_id == guest_id))
        variant = session.scalar(select(ProductVariant))
        assert cart is not None and variant is not None
        session.add(CartItem(cart_id=cart.id, variant_id=variant.id, quantity=3))
        session.commit()

    reg_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "converted@example.com", "password": "StrongPassword123!", "fullName": "Converted"},
        headers={"X-CSRF-Token": csrf},
    )
    assert reg_res.status_code == 200
    data = reg_res.json()
    assert data["user"]["id"] == guest_id
    assert data["user"]["accountType"] == "registered"
    assert data["cart"]["userId"] == guest_id
    assert data["cart"]["totalItems"] == 3


def test_register_duplicate_email_returns_409_and_validation_errors_return_422(pg_client: TestClient):
    """Return 409 for a duplicate email and 422 for malformed or extra input.

    Attempts registration with the seeded admin email, a malformed email, a
    too-short password, and an extra ``role`` field, asserting each status.
    """
    guest_res = pg_client.post("/api/v1/auth/guest")
    csrf = guest_res.cookies.get("csrf_token")

    # Seeded admin email already exists: admin@h4o4dy.store
    dup_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "ADMIN@H4O4DY.STORE", "password": "StrongPassword123!"},
        headers={"X-CSRF-Token": csrf},
    )
    assert dup_res.status_code == 409

    bad_email_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "not-an-email", "password": "StrongPassword123!"},
        headers={"X-CSRF-Token": csrf},
    )
    assert bad_email_res.status_code == 422

    short_pw_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "valid@example.com", "password": "short"},
        headers={"X-CSRF-Token": csrf},
    )
    assert short_pw_res.status_code == 422

    extra_field_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "valid@example.com", "password": "StrongPassword123!", "role": "admin"},
        headers={"X-CSRF-Token": csrf},
    )
    assert extra_field_res.status_code == 422


# ---------------------------------------------------------------------------
# 3. Login states (POST /api/v1/auth/login)
# ---------------------------------------------------------------------------


def test_login_csrf_and_invalid_credentials(pg_client: TestClient):
    """Reject login without CSRF, with a wrong password, or an unknown email.

    Asserts 403 for the missing CSRF token and 401 for both credential
    failures.
    """
    no_csrf = pg_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@h4o4dy.store", "password": "admin123456"},
    )
    assert no_csrf.status_code == 403

    guest_res = pg_client.post("/api/v1/auth/guest")
    csrf = guest_res.cookies.get("csrf_token")

    wrong_pw = pg_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@h4o4dy.store", "password": "wrong-password"},
        headers={"X-CSRF-Token": csrf},
    )
    assert wrong_pw.status_code == 401

    unknown_email = pg_client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "Password123!"},
        headers={"X-CSRF-Token": csrf},
    )
    assert unknown_email.status_code == 401


def test_login_succeeds_without_guest_and_merges_guest_cart_when_present(pg_client: TestClient):
    """Log in with normalized email and merge overlapping guest cart quantities.

    Gives the registered user one unit of a variant and the guest two of it
    plus four of another, then asserts the merged quantity map, total, and the
    removal of the guest account.
    """
    # Register a user with 1 item in cart
    g1 = pg_client.post("/api/v1/auth/guest")
    csrf1 = g1.cookies.get("csrf_token")
    reg = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "buyer@example.com", "password": "StrongPassword123!"},
        headers={"X-CSRF-Token": csrf1},
    )
    assert reg.status_code == 200
    reg_id = reg.json()["user"]["id"]

    with get_session_factory()() as session:
        variants = session.scalars(select(ProductVariant).limit(2)).all()
        assert len(variants) >= 2
        v1_id, v2_id = variants[0].id, variants[1].id
        reg_cart = session.scalar(select(Cart).where(Cart.user_id == reg_id))
        assert reg_cart is not None
        session.add(CartItem(cart_id=reg_cart.id, variant_id=v1_id, quantity=1))
        session.commit()

    # Logout, then start a new guest session with overlapping + new cart items
    pg_client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": reg.cookies.get("csrf_token")})
    pg_client.cookies.clear()

    g2 = pg_client.post("/api/v1/auth/guest")
    guest_id = g2.json()["user"]["id"]
    csrf2 = g2.cookies.get("csrf_token")

    with get_session_factory()() as session:
        guest_cart = session.scalar(select(Cart).where(Cart.user_id == guest_id))
        assert guest_cart is not None
        session.add_all(
            [
                CartItem(cart_id=guest_cart.id, variant_id=v1_id, quantity=2),
                CartItem(cart_id=guest_cart.id, variant_id=v2_id, quantity=4),
            ]
        )
        session.commit()

    login_res = pg_client.post(
        "/api/v1/auth/login",
        json={"email": "  BUYER@Example.COM ", "password": "StrongPassword123!"},
        headers={"X-CSRF-Token": csrf2},
    )
    assert login_res.status_code == 200
    data = login_res.json()
    assert data["user"]["id"] == reg_id
    quantities = {item["variantId"]: item["quantity"] for item in data["cart"]["items"]}
    assert quantities == {v1_id: 3, v2_id: 4}
    assert data["cart"]["totalItems"] == 7

    with get_session_factory()() as session:
        assert session.scalar(select(User).where(User.id == guest_id)) is None


# ---------------------------------------------------------------------------
# 4. Token refresh & logout states (POST /api/v1/auth/refresh & /logout)
# ---------------------------------------------------------------------------


def test_refresh_rotation_reuse_rejection_and_error_cases(pg_client: TestClient):
    """Rotate refresh tokens and reject reuse, wrong token types, and expiry.

    Asserts 403 without CSRF, 401 without a refresh cookie, a new refresh token
    on valid use, and 401 for a reused, wrong-type, or expired token.
    """
    guest_res = pg_client.post("/api/v1/auth/guest")
    guest_id = guest_res.json()["user"]["id"]
    csrf1 = guest_res.cookies.get("csrf_token")
    refresh1 = guest_res.cookies.get("refresh_token")
    access1 = guest_res.cookies.get("access_token")

    # Missing CSRF -> 403
    assert pg_client.post("/api/v1/auth/refresh").status_code == 403

    # Missing refresh cookie -> 401
    pg_client.cookies.clear()
    pg_client.cookies.set("csrf_token", csrf1)
    missing_res = pg_client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf1})
    assert missing_res.status_code == 401

    # Valid refresh -> rotates token & issues new cookies
    pg_client.cookies.set("refresh_token", refresh1)
    ref_res = pg_client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf1})
    assert ref_res.status_code == 200
    csrf2 = ref_res.cookies.get("csrf_token")
    refresh2 = ref_res.cookies.get("refresh_token")
    assert refresh2 != refresh1

    # Reusing already-rotated refresh1 -> 401 and clears cookies
    pg_client.cookies.clear()
    pg_client.cookies.set("refresh_token", refresh1)
    pg_client.cookies.set("csrf_token", csrf2)
    reuse_res = pg_client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf2})
    assert reuse_res.status_code == 401

    # Wrong token type (access token in refresh_token cookie) -> 401
    pg_client.cookies.clear()
    pg_client.cookies.set("refresh_token", access1)
    pg_client.cookies.set("csrf_token", csrf2)
    wrong_type_res = pg_client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf2})
    assert wrong_type_res.status_code == 401

    # Expired refresh token -> 401
    pg_client.cookies.clear()
    pg_client.cookies.set("refresh_token", _make_expired_jwt(guest_id, token_type="refresh"))
    pg_client.cookies.set("csrf_token", csrf2)
    expired_res = pg_client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf2})
    assert expired_res.status_code == 401


def test_logout_revokes_session_and_handles_missing_refresh_cookie(pg_client: TestClient):
    """Revoke the server-side session on logout and tolerate a missing refresh cookie.

    Asserts 403 without CSRF, 200 on valid logout, 401 when refreshing with the
    revoked token, and 200 when logging out without a refresh token.
    """
    guest_res = pg_client.post("/api/v1/auth/guest")
    csrf = guest_res.cookies.get("csrf_token")
    refresh = guest_res.cookies.get("refresh_token")

    # Missing CSRF -> 403
    assert pg_client.post("/api/v1/auth/logout").status_code == 403

    # Valid logout revokes DB session
    logout_res = pg_client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf})
    assert logout_res.status_code == 200

    # Subsequent refresh with revoked token -> 401
    pg_client.cookies.set("refresh_token", refresh)
    pg_client.cookies.set("csrf_token", csrf)
    assert pg_client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf}).status_code == 401

    # Logout without refresh_token still succeeds
    pg_client.cookies.clear()
    pg_client.cookies.set("csrf_token", csrf)
    assert pg_client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf}).status_code == 200


# ---------------------------------------------------------------------------
# 5. Profile (/me) and Role-Based Access Control (/admin/check)
# ---------------------------------------------------------------------------


def test_me_endpoint_unauthenticated_guest_and_registered_with_orders(pg_client: TestClient):
    """Exercise /me across unauthenticated, guest, wrong-token, and registered states.

    Asserts 401 when unauthenticated, wrong token type, or expired; empty
    orders for a guest; and the profile, cart, and order for a registered user.
    """
    # Unauthenticated -> 401
    assert pg_client.get("/api/v1/auth/me").status_code == 401

    # Guest /me -> 200 with empty orders
    guest_res = pg_client.post("/api/v1/auth/guest")
    guest_id = guest_res.json()["user"]["id"]
    csrf = guest_res.cookies.get("csrf_token")
    refresh_token = guest_res.cookies.get("refresh_token")

    guest_me = pg_client.get("/api/v1/auth/me")
    assert guest_me.status_code == 200
    assert guest_me.json()["user"]["accountType"] == "guest"
    assert guest_me.json()["orders"] == []

    # Wrong token type in access_token cookie -> 401
    saved_access = pg_client.cookies.get("access_token")
    pg_client.cookies.clear()
    pg_client.cookies.set("access_token", refresh_token)
    assert pg_client.get("/api/v1/auth/me").status_code == 401

    # Expired access token -> 401
    pg_client.cookies.clear()
    pg_client.cookies.set("access_token", _make_expired_jwt(guest_id, token_type="access"))
    assert pg_client.get("/api/v1/auth/me").status_code == 401

    # Restore valid token, convert to registered, add cart item + order
    pg_client.cookies.clear()
    pg_client.cookies.set("access_token", saved_access)
    pg_client.cookies.set("csrf_token", csrf)
    reg_res = pg_client.post(
        "/api/v1/auth/register",
        json={"email": "profile@example.com", "password": "StrongPassword123!", "fullName": "Profile User"},
        headers={"X-CSRF-Token": csrf},
    )
    assert reg_res.status_code == 200

    with get_session_factory()() as session:
        cart = session.scalar(select(Cart).where(Cart.user_id == guest_id))
        variant = session.scalar(select(ProductVariant))
        assert cart is not None and variant is not None
        session.add(CartItem(cart_id=cart.id, variant_id=variant.id, quantity=1))
        session.add(
            Order(
                user_id=guest_id,
                order_number="H404DY-INT-001",
                idempotency_key="int-idemp-001",
                payment_method="cod",
                customer_name="Profile User",
                customer_phone="+201000000001",
                shipping_address="123 Nile St",
                shipping_city="Cairo",
                subtotal=variant.price,
                shipping_fee=0,
                total=variant.price,
                status="confirmed",
            )
        )
        session.commit()

    reg_me = pg_client.get("/api/v1/auth/me")
    assert reg_me.status_code == 200
    me_data = reg_me.json()
    assert me_data["user"]["email"] == "profile@example.com"
    assert me_data["cart"]["totalItems"] == 1
    assert len(me_data["orders"]) == 1
    assert me_data["orders"][0]["orderNumber"] == "H404DY-INT-001"


def test_admin_check_enforces_authentication_and_admin_role(pg_client: TestClient):
    """Enforce authentication and the admin role on the admin verification endpoint.

    Asserts 401 when unauthenticated, 403 for guests and registered customers,
    and 200 for the seeded admin after a successful login.
    """
    # Unauthenticated -> 401
    assert pg_client.get("/api/v1/auth/admin/check").status_code == 401

    # Guest -> 403
    guest_res = pg_client.post("/api/v1/auth/guest")
    csrf = guest_res.cookies.get("csrf_token")
    assert pg_client.get("/api/v1/auth/admin/check").status_code == 403

    # Registered customer -> 403
    pg_client.post(
        "/api/v1/auth/register",
        json={"email": "customer@example.com", "password": "StrongPassword123!"},
        headers={"X-CSRF-Token": csrf},
    )
    assert pg_client.get("/api/v1/auth/admin/check").status_code == 403

    # Seeded admin -> 200
    pg_client.cookies.clear()
    g_admin = pg_client.post("/api/v1/auth/guest")
    csrf_admin = g_admin.cookies.get("csrf_token")
    login_admin = pg_client.post(
        "/api/v1/auth/login",
        json={"email": "admin@h4o4dy.store", "password": "admin123456"},
        headers={"X-CSRF-Token": csrf_admin},
    )
    assert login_admin.status_code == 200
    admin_check = pg_client.get("/api/v1/auth/admin/check")
    assert admin_check.status_code == 200
    assert "admin access verified" in admin_check.json()["message"].lower()
