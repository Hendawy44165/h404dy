# P0 Storefront on PostgreSQL — Validation Plan and Results

## Acceptance run

Run on an empty, isolated PostgreSQL database:

1. Verify app startup without the database reports unavailable rather than
   returning catalog fixtures.
2. Run schema initialization; inspect created tables against `store.dbml`.
3. Verify categories/products are empty before seed.
4. Verify seeding refuses when opt-in variables are absent or environment is
   not local/test.
5. Seed twice; verify unique categories/products/variants and stable counts.
6. Start FastAPI and Next.js; use the browser through same-origin `/api/v1`.
7. Browse categories/search/filter/sort; open a product; check available and
   unavailable variants.
8. Add a variant, reload the page/server, verify its cart persists; update and
   remove it; verify DB/API totals match.
9. Checkout using a genuinely enabled method; verify order and inventory in
   PostgreSQL, reload confirmation, and verify persisted status.
10. Make two independent clients contend for the last unit; exactly one
    checkout must succeed.
11. Stop/restart API and verify cart/order persistence.
12. Check API/DB errors produce visible retryable frontend errors and no
    success-shaped state.

## Automated commands

- `cd api && uv run pytest -q`
- `cd web && npm test`
- `cd web && API_BACKEND_ORIGIN=... npm run build`
- API + web running: `cd web && npm run test:integration`
- Browser journey must be run against the PostgreSQL-backed service; an
  in-process mock or SQLite-only pass does not satisfy this gate.

## Results

- **PostgreSQL bootstrap:** Passed on an isolated PostgreSQL 15 instance. Fresh
  schema created 14 tables; explicit seed loaded 8 products. A second seed
  left normalized row counts unchanged: 5 categories, 8 products, 56 variants,
  and 56 inventory rows. A separate freshly initialized database reported
  zero categories and products before seeding.
- **Failure behavior:** Passed. An API request without `DATABASE_URL` returns
  HTTP 503 with `{"detail":"Database unavailable"}`; it does not fall back to
  catalog fixtures.
- **Automated API tests:** `cd api && uv run pytest -q` — 24 tests passed.
  These fast tests use isolated SQLite; PostgreSQL checks below are separate.
- **Frontend tests/build:** `cd web && npm test` — 18 tests passed.
  `API_BACKEND_ORIGIN=http://127.0.0.1:8000 npm run build` completed,
  including TypeScript validation.
- **Live API and Next.js proxy:** Passed against PostgreSQL. `/health`, catalog
  search/sort, the legacy categories/products endpoints, and the complete
  same-origin `npm run test:integration` catalog → cart → COD checkout → order
  lookup journey returned successfully.
- **Live browser journey:** Passed against PostgreSQL. Opened product detail,
  added a selected variant, submitted checkout, and viewed the confirmation.
  PostgreSQL contained the confirmed order and reduced inventory. After
  restarting the API, reloading the confirmation still showed the same order.
- **Concurrency:** Passed against PostgreSQL with two independent guest carts
  competing for the final unit; checkout responses were exactly HTTP 200 and
  HTTP 409, leaving no negative inventory.
- **Paymob:** Intentionally not offered or accepted. Official docs were
  reviewed, but exact request/webhook verification could not be established in
  this environment.
