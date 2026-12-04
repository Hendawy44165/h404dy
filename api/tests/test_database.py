"""Tests for the database service layer, ORM schema, and transactions.

Covers the ``get_session`` generator lifecycle, catalog/category/product/cart/
order queries, uniqueness and foreign-key constraints, cascade deletes, and
transaction rollback semantics against the in-memory test database.
"""

import pytest
from datetime import UTC, datetime, timedelta
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from api.app.database.entities import (
    Cart,
    CartItem,
    Category,
    Color,
    Inventory,
    Order,
    OrderItem,
    Product,
    ProductImage,
    ProductVariant,
    User,
    UserSession,
)
from api.app.seed import seed_catalog
from api.app.database.database import (
    H404dyDB,
    get_session,
    get_session_factory,
    initialize_schema,
)


def test_get_session_generator_lifecycle(session_factory, monkeypatch):
    """Verify get_session yields an active session and closes it cleanly upon exit.

    Wraps the session's ``close`` method with a spy, exhausts the generator,
    and asserts ``StopIteration`` is raised after close was called.
    """
    monkeypatch.setattr("api.app.database.database.get_session_factory", lambda: session_factory)
    gen = get_session()
    session = next(gen)
    assert isinstance(session, Session)

    closed = False
    original_close = session.close

    def spy_close():
        """Mark the session as closed, then delegate to the real close method."""
        nonlocal closed
        closed = True
        original_close()

    session.close = spy_close

    # Exhaust generator and verify session is closed
    with pytest.raises(StopIteration):
        next(gen)
    assert closed


def test_database_service_categories(session_factory):
    """Verify category listing and existence queries against active products.

    Seeds the catalog, asserts categories expose ``name`` and ``slug``, and
    checks that existing and non-existent slugs are reported correctly.
    """
    with session_factory() as session:
        seed_catalog(session)
        categories = H404dyDB.fetch_categories(session)
        assert len(categories) > 0
        assert all("name" in cat and "slug" in cat for cat in categories)

        # First seeded category exists
        first_slug = categories[0]["slug"]
        assert H404dyDB.category_exists(session, first_slug) is True
        assert H404dyDB.category_exists(session, "non-existent-category") is False


def test_database_service_catalog_search_and_filters(session_factory):
    """Verify catalog search with Arabic/English terms, filters, and price sorting.

    Seeds the catalog, searches in both languages, filters by size and stock,
    and asserts ascending/descending price ordering at the boundaries.
    """
    with session_factory() as session:
        seed_catalog(session)

        # Arabic keyword search
        arabic_results, ar_count = H404dyDB.fetch_catalog(session, q="هودي")
        assert ar_count > 0
        assert len(arabic_results) > 0

        # English keyword search
        eng_results, en_count = H404dyDB.fetch_catalog(session, q="hoodie")
        assert en_count > 0

        # Filtering by size
        size_results, size_count = H404dyDB.fetch_catalog(session, size=["L"])
        assert size_count > 0
        for prod in size_results:
            assert "L" in prod["sizes"]

        # Filtering by in_stock
        in_stock_results, in_stock_count = H404dyDB.fetch_catalog(session, in_stock=True)
        assert in_stock_count > 0
        assert all(prod["inStock"] is True for prod in in_stock_results)

        # Price sorting: ascending and descending
        asc_results, _ = H404dyDB.fetch_catalog(session, sort="price-asc", limit=10)
        desc_results, _ = H404dyDB.fetch_catalog(session, sort="price-desc", limit=10)
        assert asc_results[0]["price"] <= asc_results[-1]["price"]
        assert desc_results[0]["price"] >= desc_results[-1]["price"]


def test_database_service_product_lookup(session_factory):
    """Verify product retrieval by slug and by catalog key.

    Fetches a seeded product, asserts both lookups resolve to the same record,
    and confirms unknown identifiers return ``None``.
    """
    with session_factory() as session:
        seed_catalog(session)
        products, _ = H404dyDB.fetch_catalog(session, limit=1)
        target = products[0]

        by_slug = H404dyDB.fetch_product_by_slug(session, target["slug"])
        assert by_slug is not None
        assert by_slug["id"] == target["id"]
        assert by_slug["slug"] == target["slug"]

        by_id = H404dyDB.fetch_product_by_id(session, target["id"])
        assert by_id is not None
        assert by_id["slug"] == target["slug"]

        assert H404dyDB.fetch_product_by_slug(session, "unknown-slug") is None
        assert H404dyDB.fetch_product_by_id(session, "unknown-id") is None


def test_database_service_user_cart_lifecycle(session_factory):
    """Verify user cart creation, reuse, and loading.

    Creates a guest user and cart, asserts repeated creation reuses the same
    cart, and that loading returns the cart while an unknown id returns
    ``None``.
    """
    with session_factory() as session:
        user = H404dyDB.create_user(session, account_type="guest", role="customer")
        cart = H404dyDB.get_or_create_user_cart(session, user.id)
        session.commit()
        assert cart.id is not None
        assert cart.user_id == user.id

        same_cart = H404dyDB.get_or_create_user_cart(session, user.id)
        assert same_cart.id == cart.id

        loaded = H404dyDB.load_cart(session, cart.id)
        assert loaded is not None
        assert loaded.id == cart.id
        assert H404dyDB.load_cart(session, 999999) is None


def test_database_service_variant_and_inventory_queries(session_factory):
    """Verify variant lookup by attributes, ID, and corresponding inventory.

    Seeds the catalog, resolves a variant by product/color/size and by id, and
    asserts its inventory record references the same variant.
    """
    with session_factory() as session:
        seed_catalog(session)
        products, _ = H404dyDB.fetch_catalog(session, limit=1)
        product = products[0]
        color_name = product["colors"][0]["name"]
        size = product["sizes"][0]

        variant = H404dyDB.find_variant(session, product["id"], color_name, size)
        assert variant is not None
        assert variant.size == size
        assert variant.color.name == color_name

        by_id = H404dyDB.find_variant_by_id(session, variant.id, include_product_images=True)
        assert by_id is not None
        assert by_id.id == variant.id

        inv = H404dyDB.find_inventory(session, variant.id)
        assert inv is not None
        assert inv.variant_id == variant.id


def test_database_service_orders_and_idempotency(session_factory):
    """Verify order retrieval by idempotency key and order number.

    Inserts a confirmed order, asserts it is found by idempotency key and
    order number for its user, that an unknown key returns ``None``, and that
    it appears in the user's order list.
    """
    with session_factory() as session:
        user = User(account_type="guest", role="customer")
        session.add(user)
        session.flush()

        order = Order(
            user_id=user.id,
            order_number="H4-TEST-001",
            idempotency_key="idemp-key-12345",
            status="confirmed",
            payment_method="cod",
            payment_status="pending",
            subtotal=1000,
            shipping_fee=0,
            total=1000,
            customer_name="Test Customer",
            customer_phone="01000000000",
            shipping_city="Cairo",
            shipping_address="123 Test St",
        )
        session.add(order)
        session.commit()

        by_idemp = H404dyDB.order_by_idempotency_key(session, user.id, "idemp-key-12345")
        assert by_idemp is not None
        assert by_idemp.order_number == "H4-TEST-001"

        assert H404dyDB.order_by_idempotency_key(session, user.id, "nonexistent-key") is None

        by_num = H404dyDB.order_for_user(session, user.id, "H4-TEST-001")
        assert by_num is not None
        assert by_num.id == order.id

        user_orders = H404dyDB.orders_for_user(session, user.id)
        assert len(user_orders) == 1
        assert user_orders[0].id == order.id


def test_schema_unique_constraints(session_factory):
    """Verify unique constraint violations raise IntegrityError.

    Attempts duplicate category slugs and duplicate product catalog keys,
    asserting each second insert fails and can be rolled back.
    """
    with session_factory() as session:
        # Category slug uniqueness
        cat1 = Category(name="Category A", slug="cat-slug")
        cat2 = Category(name="Category B", slug="cat-slug")
        session.add(cat1)
        session.commit()

        session.add(cat2)
        with pytest.raises(IntegrityError):
            session.commit()
        session.rollback()

        # Product catalog_key uniqueness
        prod1 = Product(
            catalog_key="PROD-KEY-1",
            category_id=cat1.id,
            name="Prod 1",
            name_en="Prod 1",
            name_ar="منتج 1",
            slug="prod-1",
            image_alt="Alt",
        )
        prod2 = Product(
            catalog_key="PROD-KEY-1",
            category_id=cat1.id,
            name="Prod 2",
            name_en="Prod 2",
            name_ar="منتج 2",
            slug="prod-2",
            image_alt="Alt",
        )
        session.add(prod1)
        session.commit()

        session.add(prod2)
        with pytest.raises(IntegrityError):
            session.commit()
        session.rollback()


def test_schema_foreign_key_and_cascade_constraints(session_factory):
    """Verify foreign key enforcement and cascade deletion on products.

    Asserts a product with a missing category raises ``IntegrityError``, and
    that deleting a valid product also deletes its variants and images.
    """
    with session_factory() as session:
        cat = Category(name="Apparel", slug="apparel")
        color = Color(name="Black", name_ar="أسود", hex_code="#000000")
        session.add_all([cat, color])
        session.commit()

        # Foreign key failure: non-existent category
        invalid_prod = Product(
            catalog_key="INVALID-PROD",
            category_id=999999,
            name="Invalid",
            name_en="Invalid",
            name_ar="غير صالح",
            slug="invalid-prod",
            image_alt="Alt",
        )
        session.add(invalid_prod)
        with pytest.raises(IntegrityError):
            session.commit()
        session.rollback()

        # Create valid product with variants and images
        valid_prod = Product(
            catalog_key="VALID-PROD",
            category_id=cat.id,
            name="Valid",
            name_en="Valid",
            name_ar="صالح",
            slug="valid-prod",
            image_alt="Alt",
        )
        session.add(valid_prod)
        session.flush()

        variant = ProductVariant(
            product_id=valid_prod.id,
            color_id=color.id,
            size="M",
            price=500,
            original_price=600,
            sku="SKU-VALID-M",
        )
        image = ProductImage(product_id=valid_prod.id, color_id=color.id, image_url="/img.png")
        session.add_all([variant, image])
        session.commit()

        variant_id = variant.id
        image_id = image.id

        # Cascade deletion: deleting product must delete its variants and images
        session.delete(valid_prod)
        session.commit()

        assert session.scalar(select(ProductVariant).where(ProductVariant.id == variant_id)) is None
        assert session.scalar(select(ProductImage).where(ProductImage.id == image_id)) is None


def test_transaction_atomicity_and_rollback(session_factory):
    """Verify atomic rollback leaves database unmutated after an aborted transaction.

    Flushes a new user, rolls back before commit, and asserts the user count is
    unchanged and the row is absent.
    """
    with session_factory() as session:
        initial_users_count = len(session.scalars(select(User)).all())

        # Begin transaction and add a user
        session.add(User(account_type="customer", email="temp@test.com", full_name="Temp User"))
        session.flush()

        # Explicit rollback before commit
        session.rollback()

        final_users_count = len(session.scalars(select(User)).all())
        assert final_users_count == initial_users_count
        assert session.scalar(select(User).where(User.email == "temp@test.com")) is None
