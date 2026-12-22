# API reference

Base: http://localhost:5000/api locally. On deployed service use the deployed HTTPS origin + /api.
All protected endpoints require `Authorization: Bearer <accessToken>`. Refresh/logout use the HttpOnly cookie. IDs are 24-character MongoDB ObjectIds unless noted. Most responses contain `success`; validation errors contain `errors` and `message`. Stripe webhook uses the signed raw request.

| Method | Path | Access | Input |
| --- | --- | --- | --- |
| GET | /health | Public | None |
| POST | /auth/register | Public | name, email, password |
| POST | /auth/login | Public | email, password |
| POST | /auth/refresh | Cookie | None |
| POST | /auth/logout | Cookie | None |
| GET | /auth/me | Auth | None |
| PATCH | /users/me | Auth | name, address object |
| PATCH | /users/me/password | Auth | currentPassword, newPassword |
| GET | /products/categories | Public | None |
| GET | /products | Public | search, category slug, minPrice/maxPrice cents, minRating, inStock=true, sort, page, limit |
| GET | /products/:slug | Public | Slug |
| POST | /products | Admin | name, description, price cents, category ID, stock, sku, images[] |
| PATCH | /products/:id | Admin | Partial product fields |
| DELETE | /products/:id | Admin | Soft delete |
| GET | /cart | Auth | None |
| PUT | /cart/items | Auth | productId, quantity |
| DELETE | /cart/items/:productId | Auth | None |
| POST | /cart/merge | Auth | mergeId UUID, items array of productId/quantity |
| POST | /orders | Auth | checkoutKey UUID, shippingAddress |
| GET | /orders | Auth | None |
| GET | /orders/:id | Owner | Order ID |
| POST | /orders/:id/pay | Owner | None; returns hosted URL |
| POST | /orders/:id/cancel | Owner | None |
| POST | /payments/webhook | Stripe signature | Raw Stripe event |
| GET | /reviews/:productId | Public | Product ID |
| PUT | /reviews/:productId | Delivered customer | rating 1–5, comment; creates or edits |
| DELETE | /reviews/:productId | Customer | Deletes own review |
| GET | /admin/dashboard | Admin | None |
| GET | /admin/orders | Admin | Optional status, from/to (YYYY-MM-DD) |
| PATCH | /admin/orders/:id/status | Admin | status: shipped or delivered |
| GET | /admin/users | Admin | None |
| PATCH | /admin/users/:id/deactivate | Admin | Customer ID |
| POST | /uploads/image | Admin | multipart/form-data: image (JPEG/PNG/WebP, max 5 MB) |

Products sort choices: newest, price-asc, price-desc, rating. Address fields: line1, city, state, postalCode, country.

## Manual acceptance checks
1. Register unique customer (201); duplicate register (409); login (200); wrong password (401).
2. GET /auth/me with valid token (200), stale or missing token (401). Refresh twice and verify rotated cookie; replay old cookie should fail. Logout and refresh (401).
3. Customer attempting POST/PATCH /products or /admin/dashboard (403).
4. Catalog search, category and min/max cents filters; verify total/pages and URL navigation.
5. PUT cart quantity above stock (409); invalid product ID or extra price field (400); cart remains unchanged.
6. Guest cart merge then repeat exact mergeId; quantity must not double.
7. Create an order; verify current stock decreased, snapshot and totals are correct; repeat checkoutKey and verify same order ID and unchanged stock.
8. **Concurrent last-unit test:** create two separate customers, each with its own valid access token. Put the same available stock=1 product in both carts. Send two order POST requests concurrently with distinct checkoutKeys. Expect one pending order, one 409, stock zero, and no second order. Cancel the successful pending order to restore stock. Do not use the same account/cart.
9. Start Stripe test Checkout; ensure returned hosted page amount agrees with order. Complete with test card. Inspect CLI/destination HTTP 200; verify order paid. Resend the same completed event and ensure state and stock do not change again.
10. Pending cancellation and expiration restore stock exactly once. Paid cancellation only after test refund succeeds. No cancel after shipped.
11. Admin move paid → shipped → delivered; customer review becomes allowed. Edit/delete review and check product avgRating/reviewCount.
12. Upload image as admin, edit product, confirm preview and frontend image. Deactivate demo user and verify auth blocks access.
13. Test mobile widths 360/768/1280px, empty/error states, profile and direct URL refresh. Build and run production Lighthouse on product list.
14. Repeat the core flow against the deployed live link; verify real deployed webhook secret is configured.
