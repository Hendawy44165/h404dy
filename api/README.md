# H404DY API

FastAPI serves the storefront API at `/api/v1`. The current demo reads products
from `seed/catalog.json`; anonymous carts and demo orders are held in API
process memory and keyed by an `HttpOnly` `h4_cart` cookie. Keep this single
process for local demos. A restart loses active carts and orders, and this
storage is not suitable for multi-worker or production use.

## Local setup

Requires Python 3.12 or newer and [uv](https://docs.astral.sh/uv/).

From `api/`:

```sh
uv sync
uv run uvicorn app.main:app --reload
```

The API listens at `http://127.0.0.1:8000`; interactive OpenAPI docs are at
`/docs`.

## Storefront API

- `GET /api/v1/products` — catalog list, search, filters, sorting, pagination.
- `GET /api/v1/products/{slug}` — product details and inventory by variant.
- `GET /api/v1/cart` — read the cookie-associated cart.
- `POST /api/v1/cart/items` — add an in-stock product variant.
- `PATCH /api/v1/cart/items/{itemKey}` — update quantity.
- `DELETE /api/v1/cart/items/{itemKey}` — remove a cart line.
- `POST /api/v1/checkout` — create a demo order using COD or pending-payment state.
- `GET /api/v1/orders/{orderId}` — read the demo order status.

Product listing supports `q`, repeated `size` and `colorName`, `material`,
`inStock`, `minPrice`, `maxPrice`, `sort=price-asc|price-desc`, `limit`, and
`offset`. Responses use `{items, totalCount, nextOffset}`. Prices and stock
are read from the checked-in demo catalog; checkout re-reads current price and
stock before creating an order.

The cart cookie is host-only, `HttpOnly`, `SameSite=Lax`, and path `/`. The API
does not yet integrate authentication, durable order/cart storage, atomic
inventory reservation, cancellation, or Paymob. The Paymob choice only creates
a pending-payment demo order and is not a successful payment.

## Validation

```sh
uv run pytest -q
```

For the browser-facing integration test, start this API and the Next.js app,
then run `npm run test:integration` from `web/`. That test sends the full
catalog → cart → COD checkout → order lookup journey through the same-origin
Next.js proxy.
