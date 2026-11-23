import pytest
from sqlalchemy import func, select

from api.app.database.entities import Category, Inventory, Product, ProductVariant
from api.app.seed import ensure_demo_seed_allowed, load_seed_records, seed_catalog


def test_seed_requires_explicit_development_opt_in():
    with pytest.raises(RuntimeError, match="ALLOW_DEMO_SEED=1"):
        ensure_demo_seed_allowed(environment="production", allow_demo_seed="1")
    with pytest.raises(RuntimeError, match="ALLOW_DEMO_SEED=1"):
        ensure_demo_seed_allowed(environment="development", allow_demo_seed="0")


def test_seed_upserts_normalized_catalog_without_duplicates(session_factory):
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
