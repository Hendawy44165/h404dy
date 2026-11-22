# H404DY API

FastAPI owns the first backend slice: the PostgreSQL-backed product catalog and
anonymous cart at `/api/v1`. Product pricing and variant stock come from the
seeded database; anonymous cart tokens are issued in an `HttpOnly` `h4_cart`
cookie and only their SHA-256 digests are stored in PostgreSQL.

## Requirements

- Python 3.11 or newer
- [uv](https://docs.astral.sh/uv/)
- PostgreSQL 14 or newer, installed locally (no Docker required)

## Local setup

From `apps/api`:

```sh
uv sync
createdb h4o4dy
export DATABASE_URL='postgresql+psycopg://postgres:postgres@localhost:5432/h4o4dy'
export APP_ENV=development
export ALLOW_DEMO_SEED=1
uv run python -m app.cli init-db
uv run python -m app.cli seed
uv run uvicorn app.main:app --reload
```

Set `DATABASE_URL` to match the local PostgreSQL role and database. On later
catalog updates, rerun `uv run python -m app.cli seed`; it deterministically
inserts or updates only the eight source catalog IDs and leaves other rows
untouched. Demo seeding requires both an explicit supported local `APP_ENV`
(`development`, `local`, or `test`) and `ALLOW_DEMO_SEED=1`; it refuses to run
in other environments, including production/live. The combined
`uv run python -m app.cli setup` command runs schema initialization and seeding
together. Schema initialization uses SQLAlchemy metadata only; this project
intentionally has no migration framework.

The API listens at `http://127.0.0.1:8000`. Health is available at `/health`,
and `/ready` additionally checks PostgreSQL connectivity and initialized
tables. Interactive OpenAPI docs are at `/docs`.

The catalog seed in `seed/catalog.json` is a checked-in snapshot of
`src/features/catalog/data/MockCatalogRepository.ts`. Existing IDs, slugs,
content, color/size variants, inventory counts, and gallery ordering are
preserved. Image fields use `/images/<original-optimized-filename>.webp`
URLs; the web app must copy the referenced source assets into
`apps/web/public/images/` without renaming them.

Required source image files under
`src/shared/assets/optimized/` (all paths are relative to the repository root):

- `clean_editorial_studio_flat_lay_of_an_architectural_oversized_streetwear_hoodie.webp`
- `studio_product_flat_lay_of_an_acid_washed_dark_grey_graphic_streetwear_boxy_t.webp`
- `high_end_studio_product_photograph_of_pleated_dark_olive_utility_cargo_trousers.webp`
- `editorial_studio_still_life_of_a_relaxed_architectural_beige_linen_streetwear.webp`
- `still_life_studio_shot_of_an_unstructured_boxy_heavyweight_raw_edge_black_t.webp`
- `editorial_studio_product_still_life_of_a_relaxed_architectural_streetwear.webp`
- `minimalist_studio_product_flat_lay_of_a_structured_architectural_black_cotton.webp`
- `architectural_textile_craft_workshop_still_life_wooden_pattern_drafting_table.webp`
- `macro_detail_close_up_photograph_of_450gsm_egyptian_combed_french_terry_cotton.webp`
- `editorial_architectural_photograph_of_brutalist_cairo_urban_concrete_facade.webp`
- `close_up_architectural_detail_of_textured_limestone_masonry_wall_and_raw.webp`

## API slice

- `GET /api/v1/products?featured=true&campaign=true`
- Catalog discovery supports `q`, repeated `size` and `colorName`, `material`,
  `inStock`, `minPrice`, `maxPrice`, `sort=price-asc|price-desc`, `limit`, and
  `offset` query parameters.
- Product listing returns `{items, totalCount, nextOffset}`. Filters combine
  with AND; repeated size/color values use any-match semantics.
- `GET /api/v1/products/{slug}`
- `GET /api/v1/cart`
- `POST /api/v1/cart/items`
- `PATCH /api/v1/cart/items/{itemKey}`
- `DELETE /api/v1/cart/items/{itemKey}`

The product collection supports case-insensitive `q` search, repeatable
`size` and `colorName` filters, `material`, `inStock`, inclusive `minPrice`
and `maxPrice`, `price-asc`/`price-desc` sorting, and `limit`/`offset`
pagination. It returns `{items, totalCount, nextOffset}` with stable ID order
by default and an eight-item default page (maximum 24). The optional
`featured` and `campaign` filters remain inclusive when supplied as `true`
together. Cart totals are derived from database product prices, not request
data. Inventory is checked for each selected color and size; cart contents do
not reserve stock. Missing products/variants/lines return `404`, invalid
positive-quantity rules return `400`, and stock conflicts return `409`. Body
schema and invalid catalog query errors return `422`.

The cookie is host-only, `HttpOnly`, `SameSite=Lax`, path `/`, and `Secure`
when the request is HTTPS. When running behind a TLS-terminating proxy, serve
Uvicorn with trusted proxy headers so the request scheme reflects HTTPS.

## Tests

```sh
uv run python -m pytest
```

Tests use an isolated SQLite database and do not require a running PostgreSQL
server. `/ready` should be checked against PostgreSQL after local bootstrap.
