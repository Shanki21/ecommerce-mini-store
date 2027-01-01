# MiniStore — E-Commerce Mini Store

A MERN assessment project for a small online store with customer and admin roles. The application uses a layered Express REST API backed by MongoDB Atlas and a React client. Stripe runs **in test mode only**.

**Live demo:** [MiniStore on Render](https://ministore-mridul.onrender.com/)

**Repository:** [Shanki21/ecommerce-mini-store](https://github.com/Shanki21/ecommerce-mini-store)

## Features

- Registration, login, logout and account profile; bcrypt password hashing, 15-minute JWT access tokens, rotating refresh cookies and server-side role checks.
- Product catalog with text search, category/price/rating/stock filters, pagination, sorting and shareable URLs.
- Guest cart in browser storage; server cart for authenticated customers; merge and optimistic cart updates.
- Pending orders with price snapshots, integer-cent totals, conditional stock updates in a MongoDB transaction, Stripe Checkout, signed webhook, and stock release on cancellation/expiry.
- Review eligibility based on delivered orders; one review per customer per product; rating summary recomputed in a transaction.
- Admin dashboard with revenue, low stock, top sellers and orders today; product/stock management, order transitions and account deactivation.
- Cloudinary image upload for admins, when credentials are configured.

## Architecture

```mermaid
flowchart TD
  A[React browser UI] -->|Axios /api| B[Express routes]
  B --> M[Authentication, RBAC and Zod validation]
  M --> C[Controllers]
  C --> S[Business services]
  S --> D[(MongoDB Atlas replica set)]
  S --> P[Stripe test Checkout]
  P -->|Signed webhook| B
  S --> I[Cloudinary]
  J[Expiry scheduler] --> S
```

The backend follows routes → controllers → services → models. React Query manages asynchronous server data; Zustand manages in-memory authentication and a persistent guest cart. React Router loads feature pages lazily and guards protected/admin routes. UI guards assist navigation; all authorization is enforced at the API. The app is a modular monolith to reduce integration and deployment overhead.

## Prerequisites
- Node.js 22.12+ (or compatible supported Node runtime), npm and Git.
- MongoDB Atlas replica-set cluster and database user with access to the application database; allow the development machine's IP in Atlas.
- Stripe test/sandbox secret key and webhook signing secret; Stripe CLI for local webhooks.
- Cloudinary account for media uploads.

## Local setup

1. Clone the submitted repository; switch into the repository root.
2. Install both applications:
   ```sh
   npm ci --prefix server
   npm ci --prefix client
   ```
3. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`. Configure private values locally. Never commit .env files.
4. Start Stripe CLI in a separate terminal:
   ```sh
   stripe login
   stripe listen --events checkout.session.completed,checkout.session.expired --forward-to localhost:5000/api/payments/webhook
   ```
   Use its displayed signing secret for local STRIPE_WEBHOOK_SECRET.
5. Seed the demo data (repeatable upserts):
   ```sh
   cd server
   npm run seed
   npm run dev
   ```
6. In another terminal:
   ```sh
   cd client
   npm run dev
   ```
7. Visit http://localhost:5173. API health: http://localhost:5000/api/health. Vite proxies /api to the backend.

### Environment variables

| Server variable | Value or purpose |
| --- | --- |
| PORT | 5000 locally; platform supplies port in production |
| NODE_ENV | development / production / test |
| MONGODB_URI | MongoDB Atlas connection URI (private) |
| JWT_SECRET | Random secret, minimum 32 characters |
| CLIENT_ORIGIN | Frontend origin, e.g. http://localhost:5173; production service HTTPS URL |
| STRIPE_SECRET_KEY | Stripe sandbox/test secret key beginning sk_test_ |
| STRIPE_WEBHOOK_SECRET | Local CLI signing secret or deployed endpoint secret beginning whsec_ |
| ADMIN_EMAIL | Seeded demo administrator email |
| ADMIN_PASSWORD | Strong private demo admin password (at least 8 characters) |
| CLOUDINARY_CLOUD_NAME | Cloudinary cloud name |
| CLOUDINARY_API_KEY | Cloudinary account key |
| CLOUDINARY_API_SECRET | Private Cloudinary API secret |

Client variable: `VITE_API_URL=/api`. Do not place server credentials in any VITE_* variable. The server stores its application data in the `ecommerce_store` database. The seeded admin and category/product identifiers are upserted rather than dropping existing data.

### Stripe test workflow
Add an item, checkout with a shipping address, review totals and open the hosted test checkout. Use Stripe test card `4242 4242 4242 4242`, a valid future expiration and any three-digit CVC. The browser's success redirect alone does not prove payment. Verify that the signed `checkout.session.completed` event causes the database order to become **paid**. Expired pending orders are periodically checked (every minute and on server restart); an open Checkout session must be closed before inventory is released. Explicitly cancelling a paid order requests a test refund before restoring stock. Do not use real payment details.

## Core design decisions

**Stock and price consistency:** Cart prices are computed server side. Checkout snapshots each product's name and integer-cent price. The transaction decrements only products whose available stock is at least the requested quantity, creates the pending order and clears the cart. An out-of-stock item aborts the entire transaction. MongoDB performs retries for transient transaction errors. Checkout keys prevent recreating an order on repeated requests. Stripe session creation occurs outside the database transaction and uses a stable idempotency key.

**Payment verification:** Stripe webhook signature validation uses the raw request body before Express JSON parsing. Session ID, amount, currency, order metadata and paid status are checked. A conditional update moves only pending orders to paid. A repeated completed event cannot advance the order twice. Closing an abandoned Stripe session before the release transaction avoids accepting payment for already released stock.

**Auth and security:** Passwords are hashed with bcrypt work factor 12. JWTs expire in 15 minutes. Refresh tokens are random and hashed in MongoDB, rotated atomically and supplied in an HttpOnly cookie (Secure in production, SameSite Lax). Auth reloads the current user so disabled accounts cannot keep accessing protected routes. Zod rejects unexpected fields and MongoDB operator keys; CORS, Helmet, auth rate limits and consistent JSON errors provide further safeguards. No secrets or card information belong in request logs.

**Review consistency:** A unique compound index on user/product prevents duplicate reviews. Only delivered purchasers may review. Rating aggregate and review count are recalculated in the same transaction when reviews change.

**UI:** Product filters are stored in the URL. Requests debounce search by 400 ms. React Hook Form/Zod validates forms; optimistic quantity edits roll back on server errors. Price display uses Intl.NumberFormat. Pictures load lazily with dimension hints. The main client bundle is route-split.

## API and schema reference
- [Postman collection](docs/MiniStore.postman_collection.json) — import in Postman and set non-secret collection variables, private credentials in current/local values only.
- [Data model and ER diagram](docs/SCHEMA.md)
- [API reference and manual acceptance checks](docs/API.md)
- [Demo walkthrough checklist](docs/DEMO.md)

## Build and deployment
```sh
npm run build --prefix client
```
Deploy one Node web service using the root build/start commands:
- Build: `npm ci --prefix server && npm ci --prefix client --include=dev && npm run build --prefix client`
- Start: `npm start --prefix server`

On Render or a similar service, set runtime variables in the dashboard, set NODE_ENV=production and CLIENT_ORIGIN to the service's actual HTTPS origin, add its permitted outbound IP ranges in Atlas, and configure a Stripe test webhook to the public `/api/payments/webhook` endpoint. Use the deployed endpoint's signing secret (not the local CLI's). Express serves the built React files and falls back to index.html for client routes; /api routes are handled first. Run the seed script once for the deployed database if the catalog is empty. Verify the deployed health endpoint, login, cart, payment event and admin workflow.

## Verification and limitations

Manual verification was performed on the deployed application and local assessment build:

| Check | Result |
| --- | --- |
| Production frontend build | Passed locally and on Render; main JS chunk 118.79 KB gzipped |
| Live health and catalog | HTTP 200; 30 active products and 3 categories at final check |
| Catalog search and direct client route | Search for mouse returned a matching product; /products returned HTTP 200 |
| Authentication and session security | Registration, authenticated profile, 15-minute access token flow, refresh rotation, rejection of old refresh token, logout and post-logout refresh rejection verified |
| Profile and password | Address/name changes persisted; password update revoked refresh, old password rejected, new password accepted |
| Authorization | Anonymous cart/admin calls rejected; customer admin access returned 403; another customer's order returned 404 |
| Cart validation and merge | Excess stock rejected (409); unexpected price rejected (400); repeated merge key preserved the quantity |
| Concurrent checkout | Two test customers each requested the remaining 17 units of Storage Basket concurrently. One received 201, one received 409, and inventory became 0; the idempotent retry returned the same order |
| Cancellation and inventory | Cancelling the test order twice restored stock to 17 exactly once; test carts were cleared |
| Stripe test Checkout | Live redirect returned to MiniStore and order detail displayed Paid / Payment confirmed |
| Cloudinary | Product image URL returned HTTP 200 (image/jpeg) after admin image upload |
| Product reviews | A non-purchaser review attempt was rejected (403). Public Ball review and aggregate (one review, average 5) verified |

The concurrency test used the entire remaining inventory rather than a single-unit fixture. No real money was charged. Duplicate Stripe webhook replay, full scheduler fault recovery, complete admin CRUD regression, and Lighthouse performance scoring have not been independently verified. The main bundle size is a measured build artifact, not a Lighthouse score.

Current design tradeoffs: one active refresh session per user; revoked refresh tokens cannot mint new access tokens, while already-issued JWTs expire after 15 minutes. Server-side cart optimistic concurrency may return a conflict requiring reload/retry. Admin order/user lists are capped at 200. Seeded products without media show a fallback until images are uploaded. Free hosting may sleep while idle; the scheduler runs on startup and while active, so time-sensitive production scheduling should be moved to an always-on worker/managed scheduler. A cancelled test refund that remains processing needs retry/reconciliation; an always-on production payment reconciliation job and stronger auditing would be next improvements. No unimplemented optional bonuses are claimed.

With more time: automated transaction/concurrency and webhook integration tests, CI pipeline, Redis caching with invalidation, accessibility/performance checks on real devices, idempotent multi-session refresh/reuse detection, robust payment reconciliation and explicit refund workflow.

## Post-submission improvements

The original assessment is preserved at the `assessment-v1` tag.

- Automated tests: Jest and Supertest verify concurrent last-unit checkout, idempotent checkout/cancellation, signed Stripe webhook replay and Redis cache invalidation. React Testing Library verifies cart quantity changes, totals and removal.
- GitHub Actions runs lint, backend and frontend tests, and the production build.
- Optional Redis cache for product lists and categories, using a 60-second TTL and generation-based invalidation after product, inventory and rating changes. MongoDB remains authoritative; the application falls back to MongoDB when Redis is unavailable.

### Run tests locally

    npm test --prefix server
    npm test --prefix client

To run the Redis integration test, start Redis locally and set TEST_REDIS_URL=redis://127.0.0.1:6379/15 before running the backend tests. Redis is optional for normal operation. Set REDIS_URL to enable caching.

Locally verified: 5 backend tests and 3 frontend tests passed. Redis reconnection requires restarting the application if the connection is lost.