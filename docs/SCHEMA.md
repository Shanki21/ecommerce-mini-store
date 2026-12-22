# Data model and relationships

MongoDB collections; references are ObjectIds. Embedded order items intentionally duplicate name and price so historical purchases remain accurate.

```mermaid
erDiagram
 USER ||--o| CART : owns
 USER ||--o{ ORDER : places
 USER ||--o{ REVIEW : writes
 CATEGORY ||--o{ PRODUCT : contains
 PRODUCT ||--o{ REVIEW : receives
 CART ||--o{ CART_ITEM : embeds
 PRODUCT ||--o{ CART_ITEM : references
 ORDER ||--o{ ORDER_ITEM : embeds
 PRODUCT ||--o{ ORDER_ITEM : references
 USER {
   ObjectId _id PK
   string name
   string email UK
   string passwordHash
   string role
   bool isActive
   object address
   string refreshTokenHash
   date refreshTokenExpiresAt
 }
 CATEGORY {
   ObjectId _id PK
   string name
   string slug UK
 }
 PRODUCT {
   ObjectId _id PK
   string name
   string slug UK
   string sku UK
   string description
   int price
   ObjectId category FK
   array images
   int stock
   number avgRating
   int reviewCount
   bool isDeleted
 }
 CART {
   ObjectId _id PK
   ObjectId user FK
   string lastMergeId
 }
 CART_ITEM {
   ObjectId product FK
   int quantity
 }
 ORDER {
   ObjectId _id PK
   ObjectId user FK
   string checkoutKey
   object shippingAddress
   int subtotal
   int shipping
   int total
   string currency
   string status
   string paymentSessionId
   string paymentIntentId
   date paidAt
   date expiresAt
   bool cancellationRequested
   string refundId
 }
 ORDER_ITEM {
   ObjectId product FK
   string name
   int price
   int quantity
 }
 REVIEW {
   ObjectId _id PK
   ObjectId user FK
   ObjectId product FK
   int rating
   string comment
 }
```

## Indexes and invariants
- User.email unique; refreshTokenHash indexed for lookup.
- Category.slug unique.
- Product.slug and Product.sku unique; text index on name/description, compound category + price.
- Cart.user unique; optimistic concurrency version protects simultaneous cart saves.
- Order(user, status), Order(status, expiresAt), unique Order(user, checkoutKey).
- Review(user, product) unique.
- Prices and order totals use integer cents (USD, e.g. 1999 = $19.99). Server recalculates totals. Demo shipping is 499 cents for subtotal below 10000 cents and zero otherwise.
- Product stock cannot be oversold: conditional MongoDB decrement within a transaction.
- Orders transition pending → paid → shipped → delivered; eligible pending or paid orders can cancel and stock is released once. Admin cannot ship orders being cancelled.
- Each user may review a product only after a delivered order containing it.
