"""API-level tests for request validation, startup behavior, and database errors.

Covers pagination/sort validation on catalog endpoints, missing database
configuration, development versus production startup seeding, dependency
injection of live sessions, health checks, and mapping of SQLAlchemy failures
to HTTP 503 responses.
"""

from fastapi.testclient import TestClient

from api.app.main import app
from api.app.database.database import get_engine, get_session_factory


def test_fetch_products_endpoint_validates_required_pagination_parameters(client):
    """Reject requests missing required pagination or using unsupported sort values.

    Asserts that a missing category, a non-positive page number, and an
    unknown sort value each produce HTTP 422.
    """
    missing_category = client.get("/api/v1/fetch-products", params={"pageNumber": 1})
    invalid_page = client.get(
        "/api/v1/fetch-products",
        params={"category": "Accessories", "pageNumber": 0},
    )
    invalid_sort = client.get("/api/v1/products", params={"sort": "recent"})

    assert missing_category.status_code == 422
    assert invalid_page.status_code == 422
    assert invalid_sort.status_code == 422


def test_missing_database_configuration_returns_stable_service_error(monkeypatch):
    """Return a stable 503 payload when ``DATABASE_URL`` is absent.

    Clears the cached engine/factory, loads the app without database
    configuration, and asserts a 503 with the generic detail message.
    """
    monkeypatch.delenv("DATABASE_URL", raising=False)
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        with TestClient(app) as client:
            response = client.get("/api/v1/products")

        assert response.status_code == 503
        assert response.json() == {"detail": "Database unavailable"}
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()


def test_development_startup_automatically_creates_and_seeds_database(monkeypatch, tmp_path):
    """Create and seed a development database on first startup without duplicating data.

    Starts the app twice against a temporary SQLite file and asserts that the
    catalog is populated on the first run and that the second run keeps the
    same product count.
    """
    db_file = tmp_path / "dev_auto_seed.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("APP_ENV", "development")
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        # First startup: creates schema and seeds
        with TestClient(app) as client:
            response = client.get("/api/v1/products")
            assert response.status_code == 200
            data = response.json()
            assert data["totalCount"] > 0
            first_count = data["totalCount"]

        # Second startup: idempotent run does not duplicate records
        with TestClient(app) as client:
            response = client.get("/api/v1/products")
            assert response.status_code == 200
            assert response.json()["totalCount"] == first_count
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()


def test_production_startup_initializes_schema_without_seeding(monkeypatch, tmp_path):
    """Initialize the schema in production without loading demo seed data.

    Asserts that startup succeeds and the catalog endpoint reports zero
    products when ``APP_ENV=production``.
    """
    db_file = tmp_path / "prod_no_seed.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("APP_ENV", "production")
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        with TestClient(app) as client:
            response = client.get("/api/v1/products")
            assert response.status_code == 200
            assert response.json()["totalCount"] == 0
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()


def test_route_dependency_injects_live_session_and_persists_to_engine(monkeypatch, tmp_path):
    """Verify route uses the injected get_session dependency and persists mutations to the engine.

    Starts the app without dependency overrides, adds a seeded product to a
    guest cart via the API, then inspects the database directly to confirm the
    cart item was committed by the request's session.
    """
    db_file = tmp_path / "live_injection.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file}")
    monkeypatch.setenv("APP_ENV", "development")
    get_session_factory.cache_clear()
    get_engine.cache_clear()

    try:
        # Start client without any dependency overrides
        with TestClient(app) as live_client:
            # Fetch products to get a seeded product and variant
            catalog_resp = live_client.get("/api/v1/products")
            assert catalog_resp.status_code == 200
            items = catalog_resp.json()["items"]
            assert len(items) > 0
            product = next(item for item in items if item["inStock"])
            color_name = product["colors"][0]["name"]
            size = product["sizes"][0]

            # Start an auth session before mutating the cart
            guest_resp = live_client.post("/api/v1/auth/guest")
            assert guest_resp.status_code == 200
            csrf_token = guest_resp.cookies.get("csrf_token")
            assert csrf_token

            # Add to cart via API endpoint
            add_resp = live_client.post(
                "/api/v1/cart/items",
                json={
                    "productId": product["id"],
                    "colorName": color_name,
                    "size": size,
                    "quantity": 1,
                },
                headers={"X-CSRF-Token": csrf_token},
            )
            assert add_resp.status_code == 200

        # Query the database directly via a separate session from the engine
        from sqlalchemy import select
        from api.app.database.entities import CartItem

        with get_session_factory()() as direct_session:
            persisted_items = direct_session.scalars(select(CartItem)).all()
            assert len(persisted_items) == 1
            assert persisted_items[0].quantity == 1
    finally:
        get_session_factory.cache_clear()
        get_engine.cache_clear()


def test_health_endpoint_reports_connected_and_handles_disconnection(monkeypatch):
    """Verify /health returns 200 when DB is ready and 503 when DB is unavailable.

    Patches ``database_is_ready`` to both states and asserts the exact health
    payloads for the connected and unavailable cases.
    """
    # Healthy case
    monkeypatch.setattr("api.app.main.database_is_ready", lambda: True)
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "database": "connected"}

    # Unhealthy case
    monkeypatch.setattr("api.app.main.database_is_ready", lambda: False)
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 503
        assert response.json() == {"detail": "Database unavailable"}


def test_database_error_during_route_execution_returns_503(monkeypatch, client):
    """Verify unexpected SQLAlchemy errors in route operations map cleanly to HTTP 503.

    Replaces ``H404dyDB.fetch_catalog`` with a function that raises
    ``SQLAlchemyError`` and asserts the catalog endpoint responds with the
    generic database-unavailable detail.
    """
    from sqlalchemy.exc import SQLAlchemyError
    from api.app.database.database import H404dyDB

    def mock_fetch_catalog(*args, **kwargs):
        """Raise a simulated database failure for the patched catalog lookup.

        Args:
            *args: Ignored positional arguments.
            **kwargs: Ignored keyword arguments.

        Raises:
            SQLAlchemyError: Always, to simulate a lost database connection.
        """
        raise SQLAlchemyError("Simulated database connection loss")

    monkeypatch.setattr(H404dyDB, "fetch_catalog", mock_fetch_catalog)

    response = client.get("/api/v1/products")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
