# H404DY API

FastAPI serves the customer API at `/api/v1`. PostgreSQL is the source of
truth for catalog, inventory, carts, and orders. Normal API requests never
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

## Customer API

- `GET /api/v1/fetch-categories` and `GET /api/v1/fetch-products` — legacy
  category contracts backed by PostgreSQL.
- `GET /api/v1/products` and `GET /api/v1/products/{slug}` — catalog and detail.
- `GET /api/v1/cart`, `POST /api/v1/cart/items`,
  `PATCH /api/v1/cart/items/{itemKey}`, and
  `DELETE /api/v1/cart/items/{itemKey}` — persisted cart for the authenticated
  session. Guests may use the cart; mutations require the CSRF header.
- `POST /api/v1/checkout` — transactional cash-on-delivery order creation and
  inventory decrement. Requires a registered account.
- `GET /api/v1/orders` and `GET /api/v1/orders/{orderId}` — the authenticated
  user's persisted order history and detail.

Product listing supports `q`, repeated `size` and `colorName`, `material`,
`inStock`, `minPrice`, `maxPrice`, `sort=price-asc|price-desc`, `limit`, and
`offset`. Responses use `{items, totalCount, nextOffset}`. Prices and stock are
read from PostgreSQL; checkout locks and rechecks inventory and current prices
inside one database transaction.

## Authentication

All identity comes from `/api/v1/auth/*`:

- `POST /api/v1/auth/guest` creates or reuses a guest session.
- `POST /api/v1/auth/register` converts the current guest in place and keeps its
  cart.
- `POST /api/v1/auth/login` merges the current guest cart into the registered
  account.
- `POST /api/v1/auth/refresh` rotates the session tokens.
- `POST /api/v1/auth/logout` revokes the refresh session and clears cookies.
- `GET /api/v1/auth/me` returns the current user, cart, and orders.

Access and refresh tokens are `HttpOnly` cookies. The readable `csrf_token`
cookie must be sent as `X-CSRF-Token` on mutating auth, cart, and checkout
requests. Cart and order ownership is scoped to the authenticated user id.

### Session validation

`app/middleware/auth.py` validates the access token before any protected route
runs. The policy is:

- `/api/v1/cart`, `/api/v1/orders`, and `/api/v1/auth/me` — any authenticated
  account (guest or registered).
- `/api/v1/checkout` — registered accounts only.
- `/api/v1/auth/admin/*` — administrators only.

Public catalog, health/docs, and the auth mutation endpoints (`guest`, `login`,
`register`, `refresh`, `logout`) are not intercepted. Rejections carry an
`X-Auth-Reason` header so clients can distinguish recovery from sign-in:

- `AUTH_REQUIRED` — missing, malformed, expired, or wrong-type access token, or
  a valid token whose user no longer exists.
- `REGISTERED_REQUIRED` — a valid guest called a registered-only endpoint.
- `ADMIN_REQUIRED` — a valid non-admin called an admin endpoint.

The Next.js proxy consumes these responses: on `AUTH_REQUIRED` it refreshes and
retries the request, then falls back to a fresh guest if refresh is rejected.
`REGISTERED_REQUIRED` is returned to the frontend unchanged so guests are sent
to sign in instead of triggering a recovery loop.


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
