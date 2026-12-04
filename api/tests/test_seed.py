"""Tests for demo catalog seeding guards and idempotent upserts.

Covers the explicit ``ALLOW_DEMO_SEED`` opt-in requirement for development and
the guarantee that repeated seeding does not duplicate categories, products,
variants, or inventory rows.
"""

import pytest
from sqlalchemy import func, select

from api.app.database.entities import Category, Inventory, Product, ProductVariant
from api.app.seed import ensure_demo_seed_allowed, load_seed_records, seed_catalog


def test_seed_requires_explicit_development_opt_in():
    """Refuse demo seeding in production or without the explicit opt-in flag.

    Asserts a ``RuntimeError`` mentioning ``ALLOW_DEMO_SEED=1`` both for a
    production environment and for development without the flag.
    """
    with pytest.raises(RuntimeError, match="ALLOW_DEMO_SEED=1"):
        ensure_demo_seed_allowed(environment="production", allow_demo_seed="1")
    with pytest.raises(RuntimeError, match="ALLOW_DEMO_SEED=1"):
        ensure_demo_seed_allowed(environment="development", allow_demo_seed="0")


def test_seed_upserts_normalized_catalog_without_duplicates(session_factory):
    """Seed the catalog twice and assert row counts stay identical.

    Records counts after the first seed, runs the seed again in a fresh
    session, and asserts categories, products, variants, and inventory counts
    are unchanged with products matching the source record count.
    """
    with session_factory() as session:
        expected_products = len(load_seed_records())
        assert seed_catalog(session) == expected_products

        counts_before = (
            session.scalar(select(func.count()).select_from(Category)),
            session.scalar(select(func.count()).select_from(Product)),
            session.scalar(select(func.count()).select_from(ProductVariant)),
            session.scalar(select(func.count()).select_from(Inventory)),
        )
    with session_factory() as session:
        assert seed_catalog(session) == expected_products
        counts_after = (
            session.scalar(select(func.count()).select_from(Category)),
            session.scalar(select(func.count()).select_from(Product)),
            session.scalar(select(func.count()).select_from(ProductVariant)),
            session.scalar(select(func.count()).select_from(Inventory)),
        )

    assert counts_after == counts_before
    assert counts_after[1] == expected_products
    assert counts_after[2] == counts_after[3]
