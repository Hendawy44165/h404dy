# H404DY API

FastAPI serves the storefront API at `/api/v1`. PostgreSQL is the source of
truth for catalog, inventory, guest carts, and orders. Normal API requests never
read `seed/catalog.json`; importing it is an explicit, opt-in development task.

## Local setup

Requires Python 3.12+, [uv](https://docs.astral.sh/uv/), and PostgreSQL.
Create a local database, copy `.env.example` to `.env`, then set `DATABASE_URL`
to that database. The application has no implicit database URL or JSON fallback.

From `api/`:

```sh
uv sync
uv run --env-file .env python -m app.cli init-db
APP_ENV=development ALLOW_DEMO_SEED=1 uv run --env-file .env python -m app.cli seed
APP_ENV=development uv run --env-file .env uvicorn app.main:app --reload
```

`init-db` creates the tables from the SQLAlchemy models. `seed` upserts the
checked-in development catalog into normalized category, product, image, color,
variant, and inventory rows. Seeding refuses to run unless both opt-in
environment variables are set. Keep those variables out of production.

The API listens at `http://127.0.0.1:8000`; OpenAPI docs are at `/docs`, and
`/health` returns `503` unless PostgreSQL is reachable.

## Storefront API

- `GET /api/v1/fetch-categories` and `GET /api/v1/fetch-products` — legacy
  category contracts backed by PostgreSQL.
- `GET /api/v1/products` and `GET /api/v1/products/{slug}` — catalog and detail.
- `GET /api/v1/cart`, `POST /api/v1/cart/items`,
  `PATCH /api/v1/cart/items/{itemKey}`, and
  `DELETE /api/v1/cart/items/{itemKey}` — persisted guest cart.
- `POST /api/v1/checkout` — transactional cash-on-delivery order creation and
  inventory decrement.
- `GET /api/v1/orders` and `GET /api/v1/orders/{orderId}` — current guest
  session's persisted order history and detail.

Product listing supports `q`, repeated `size` and `colorName`, `material`,
`inStock`, `minPrice`, `maxPrice`, `sort=price-asc|price-desc`, `limit`, and
`offset`. Responses use `{items, totalCount, nextOffset}`. Prices and stock are
read from PostgreSQL; checkout locks and rechecks inventory and current prices
inside one database transaction.

The host-only `h4_cart` cookie is `HttpOnly`, `SameSite=Lax`, and contains a
random token. PostgreSQL stores only its hash. Cart/order ownership is scoped
to that guest session. The cookie is marked `Secure` outside the development,
local, and test environments.

Only cash on delivery is enabled. Paymob is intentionally rejected by the API
and omitted from checkout until its current protocol and server configuration
are verified. No pending/success-shaped payment order is created.

## Validation

```sh
uv run pytest -q
```

The automated API suite uses a fresh isolated SQLite database and exercises the
same ORM and service paths; it is not a substitute for the PostgreSQL live
acceptance run described in `../specs/features/p0-storefront-db/validation.md`.
