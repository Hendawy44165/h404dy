# P0 Storefront on PostgreSQL — Requirements

## Goal

Make the Arabic/RTL storefront use PostgreSQL as the only runtime source of
catalog, price, inventory, cart, and order data. A fresh empty database must
become usable only after explicit schema initialization and opted-in demo
seeding. Runtime failures must remain visible; no JSON, in-memory, browser
storage, or fabricated success fallback may replace a failed database call.

## Authoritative requirements

- `specs/mission.md`: customer-facing Egypt-only, Arabic/RTL store; accurate
  commerce state; no false claims; backend owns prices, inventory, orders and
  payment.
- `specs/prd.md`: FR-01–FR-15 and NFR-12–NFR-17, NFR-21–NFR-30, NFR-36,
  NFR-39 and NFR-42.
- `specs/tech-stack.md`: Next.js App Router + TypeScript + Redux Toolkit;
  FastAPI; PostgreSQL; SQLAlchemy 2.x; `/api/v1`; thin router → feature
  service → `services/database.py`; explicit opt-in demo seed; Paymob only
  after provider documentation/configuration is verified.
- `specs/store.dbml`: normalized users/sessions, catalog, variant/inventory,
  cart, order, payment and event relationships.
- `specs/roadmap.md`: P0 customer path before P1/P2; requirements → plan →
  implement → validate; browser end-to-end check for critical flows.
- `specs/features/fetch-categories.md` and `home-screen.md`: category and
  product endpoints read seeded database records, stable category ordering,
  exact camelCase contracts, explicit retryable failures.
- `specs/brainstorm.md`: do not show fake reviews, inventory, offers, or
  unintegrated payment choices; user identity/authentication must not be
  invented.

## Acceptance criteria

1. `/api/v1/fetch-categories`, `/api/v1/fetch-products`,
   `/api/v1/products`, and `/api/v1/products/{slug}` read PostgreSQL only.
2. Empty tables return real empty responses; unavailable DB returns a stable
   service error, never seed-file or mock fallback.
3. Explicit `init-db` and `seed` commands create the `store.dbml` schema and
   repeatably seed only identified demo catalog data. Seeding refuses to run
   unless `APP_ENV` is local/development/test and `ALLOW_DEMO_SEED=1`.
4. Cart identity, cart lines and orders survive API restarts using the
   HTTP-only cookie and PostgreSQL. Only a token hash is stored.
5. Backend services own cart calculations and checkout validation; routers
   only validate/adapt HTTP and translate expected domain errors.
6. Checkout uses current DB price and stock inside a transaction. Competing
   purchases cannot make inventory negative. An `Idempotency-Key` retry returns
   the original order without decrementing inventory again. The cart is cleared
   only after order creation commits.
7. Redux mirrors API responses only; it is not the price, stock or order
   authority. No browser storage may be the source of order confirmation.
8. A full live browser run can browse seeded products, select an available
   variant, add/update/remove cart lines, complete the actually enabled
   checkout method, reload the order page, and observe persisted DB state.
9. A production Paymob method is not displayed or accepted unless the
   server-side integration and verification contract are configured. A
   redirect alone cannot mark payment successful.
10. Tests cover service/data boundaries and failure cases, and the live run
    uses a fresh PostgreSQL database rather than mocked service output.

## Paymob research and current decision

Reviewed Paymob's official [integration overview](https://developers.paymob.com/paymob-docs/getting-started/overview),
[Payment Intention overview](https://developers.paymob.com/paymob-docs/acceptance/payment-intention/overview),
[create Payment Intention](https://developers.paymob.com/paymob-docs/acceptance/payment-intention/create-payment-intention),
[webhooks](https://developers.paymob.com/paymob-docs/acceptance/webhooks), and
[integration credentials](https://developers.paymob.com/paymob-docs/need-help/setup-guides/getting-integration-credentials).
The official documentation site returned only its client-rendered shell in
this environment; the API request fields and webhook verification details
could not be read reliably from those pages. No merchant credentials or
integration IDs are configured. Therefore this increment will not invent a
Paymob request, pretend to have a provider integration, or expose a Paymob
choice as working. COD can be enabled only for the explicitly agreed demo
checkout; Paymob remains unavailable until its exact contract and sandbox
configuration can be verified.

## Out of scope / open decisions

- Identity provider and authentication flow are intentionally unselected.
- Delivery coverage/fees and cancellation policy are not specified.
- Admin catalog/order management, promotions, reviews, analytics, and SMS are
  not part of this implementation slice.
- Production migrations/backups/deployment are not replaced by local metadata
  bootstrap. Follow the constitution's initial bootstrap decision; revisit
  versioned migrations before production data is accepted.
