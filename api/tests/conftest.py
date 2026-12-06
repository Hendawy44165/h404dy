"""Shared pytest fixtures for the FastAPI test suite.

Provides an isolated in-memory SQLite database with foreign-key enforcement, a
``TestClient`` whose database dependencies are overridden to use that database,
and a seeded client variant. These fixtures keep unit and API tests fast and
hermetic; tests that require a real PostgreSQL instance define their own
fixtures in their own module.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from api.app.main import app
from api.app.database.entities import Base
from api.app.seed import seed_catalog
from api.app.database.database import get_session
from api.app.router.dependencies import get_db


@pytest.fixture
def session_factory(monkeypatch):
    """Create a disposable in-memory SQLite engine and session factory.

    Forces the test environment flags, enables ``PRAGMA foreign_keys`` on each
    connection so constraint behavior matches production, and creates all ORM
    tables. The engine is disposed after the test, discarding all data.

    Args:
        monkeypatch: Pytest fixture used to set the environment variables.

    Yields:
        A ``sessionmaker`` bound to the throwaway engine.
    """
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("ALLOW_DEMO_SEED", "1")
    engine = create_engine(
        "sqlite+pysqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _record):
        """Enable SQLite foreign-key enforcement for every new connection.

        Args:
            connection: The raw DBAPI connection being opened.
            _record: Unused SQLAlchemy connection record.
        """
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    yield factory
    engine.dispose()


@pytest.fixture
def client(session_factory):
    """Provide a ``TestClient`` backed by the in-memory test database.

    Overrides both ``get_session`` and ``get_db`` so routes resolve sessions
    from ``session_factory``. Dependency overrides are removed when the test
    ends.

    Args:
        session_factory: The disposable session factory from ``session_factory``.

    Yields:
        A ``TestClient`` bound to the FastAPI app.
    """
    def override_session():
        """Yield a session from the test factory for dependency-injection overrides.

        Yields:
            A SQLAlchemy session scoped to the disposable test database.
        """
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_db] = override_session
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_session, None)
        app.dependency_overrides.pop(get_db, None)


@pytest.fixture
def seeded_client(client, session_factory):
    """Provide a ``TestClient`` whose database has been populated with seed data.

    Runs ``seed_catalog`` once against the shared test database before
    returning the client, so catalog-dependent tests have deterministic data.

    Args:
        client: The dependency-overridden test client.
        session_factory: The session factory used to write the seed data.

    Returns:
        The same ``TestClient`` with a seeded catalog.
    """
    with session_factory() as session:
        seed_catalog(session)
    return client
