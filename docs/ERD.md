# Entity Relationship Diagram

This document describes the data model for the e-commerce microservice system.
It is intended as a source reference for creating a professional ER diagram in
tools such as dbdiagram.io, DrawSQL, Lucidchart, Miro, Figma, or Mermaid.

## Modeling Notes

- Each service owns its own schema and database connection.
- Physical foreign keys exist inside service-owned schemas only.
- Cross-service references are logical references, not database-level foreign
  keys.
- Cart data is stored in Redis, so it is documented as transient state instead
  of a relational table.
- Keycloak owns the primary external identity source for the current local
  authentication flow. The auth service also keeps legacy custom-auth tables for
  registration, verification, login history, and refresh tokens.

## Services And Data Stores

```txt
Auth Service      -> PostgreSQL auth schema
User Service      -> PostgreSQL user schema
Product Service   -> PostgreSQL product schema
Inventory Service -> PostgreSQL inventory schema
Order Service     -> PostgreSQL order schema
Email Service     -> PostgreSQL email schema
Cart Service      -> Redis
Keycloak          -> Keycloak PostgreSQL database
Kong              -> Kong PostgreSQL database
```

The business ERD should focus on the service-owned application data:

```txt
Auth User
Login History
Verification Code
Refresh Token
User Profile
Product
Inventory
Inventory History
Order
Order Item
Email
Cart Session / Cart Item
```

## Full Logical ER Diagram

Use this Mermaid diagram as the first draft for the professional ERD. Relations
marked as logical references are represented here so the business flow is easy
to understand, even though they are not enforced by cross-service database
foreign keys.

```mermaid
erDiagram
  AUTH_USER ||--o{ LOGIN_HISTORY : has
  AUTH_USER ||--o{ VERIFICATION_CODE : receives
  AUTH_USER ||--o{ REFRESH_TOKEN : owns
  AUTH_USER ||--o| USER_PROFILE : "logical authUserId"

  PRODUCT ||--o| INVENTORY : "logical productId"
  INVENTORY ||--o{ INVENTORY_HISTORY : records

  USER_PROFILE ||--o{ ORDER : "logical userId/auth subject"
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : "logical productId"

  CART_SESSION ||--o{ CART_ITEM : contains
  PRODUCT ||--o{ CART_ITEM : "logical productId"
  INVENTORY ||--o{ CART_ITEM : "logical inventoryId"
  CART_SESSION ||--o| ORDER : "cartSessionId idempotency"

  ORDER ||--o{ EMAIL : "logical order email event"
  AUTH_USER ||--o{ EMAIL : "logical verification email event"

  AUTH_USER {
    string id PK
    string name
    string email UK
    string password
    Role role
    boolean verified
    AccountStatus status
    datetime createdAt
    datetime updatedAt
  }

  LOGIN_HISTORY {
    string id PK
    string userId FK
    string ipAddress
    string userAgent
    LoginAttempt attempt
    datetime loginAt
  }

  VERIFICATION_CODE {
    string id PK
    string userId FK
    VerificationStatus status
    string code
    VerificationCodeType type
    datetime issuedAt
    datetime expiresAt
    datetime verifiedAt
  }

  REFRESH_TOKEN {
    string id PK
    string userId FK
    string tokenHash UK
    datetime createdAt
    datetime expiresAt
    datetime revokedAt
  }

  USER_PROFILE {
    string id PK
    string authUserId UK
    string email UK
    string name
    string address
    string phone
    datetime createdAt
    datetime updatedAt
  }

  PRODUCT {
    string id PK
    string sku UK
    string name
    string description
    decimal price
    string inventoryId
    ProductStatus status
    datetime createdAt
    datetime updatedAt
  }

  INVENTORY {
    string id PK
    string sku UK
    string productId UK
    int quantity
    datetime createdAt
    datetime updatedAt
  }

  INVENTORY_HISTORY {
    string id PK
    ActionType actionType
    int quantityChanged
    int lastQuantity
    int newQuantity
    string inventoryId FK
    datetime createdAt
  }

  ORDER {
    string id PK
    string cartSessionId UK
    string userId
    string userName
    string userEmail
    decimal subtotal
    decimal tax
    decimal grandTotal
    OrderStatus status
    datetime createdAt
    datetime updatedAt
  }

  ORDER_ITEM {
    string id PK
    string orderId FK
    string productId
    string productName
    string sku
    decimal price
    int quantity
    decimal total
  }

  EMAIL {
    string id PK
    string sender
    string recipient
    string subject
    string body
    string source
    string messageId
    string response
    int acceptedCount
    datetime sentAt
  }

  CART_SESSION {
    string id PK
    datetime expiresAt
  }

  CART_ITEM {
    string cartSessionId FK
    string productId
    string inventoryId
    int quantity
  }
```

## Physical Tables By Service

### Auth Service

#### Auth User

Source model: `services/auth/prisma/schema.prisma` -> `User`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| name | String |  | Yes | User display name |
| email | String | UK | Yes | Unique login email |
| password | String |  | Yes | Hashed password for legacy auth |
| role | Role |  | Yes | Default `USER` |
| verified | Boolean |  | Yes | Default `false` |
| status | AccountStatus |  | Yes | Default `PENDING` |
| createdAt | DateTime |  | Yes | Default `now()` |
| updatedAt | DateTime |  | Yes | Auto-updated |

Relationships:

- `Auth User 1 -> many Login History`
- `Auth User 1 -> many Verification Code`
- `Auth User 1 -> many Refresh Token`
- `Auth User 1 -> 0..1 User Profile` through logical `authUserId`

#### Login History

Source model: `services/auth/prisma/schema.prisma` -> `LoginHistory`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| userId | String | FK | Yes | References `Auth User.id` |
| ipAddress | String |  | No | Login IP if available |
| userAgent | String |  | No | Login user agent if available |
| attempt | LoginAttempt |  | Yes | Default `SUCCESS` |
| loginAt | DateTime | IDX | Yes | Default `now()` |

Indexes:

- `userId`
- `loginAt`

#### Verification Code

Source model: `services/auth/prisma/schema.prisma` -> `VerificationCode`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| userId | String | FK | Yes | References `Auth User.id` |
| status | VerificationStatus |  | Yes | Default `PENDING` |
| code | String |  | Yes | Verification code |
| type | VerificationCodeType |  | Yes | Default `ACCOUNT_VERIFICATION` |
| issuedAt | DateTime |  | Yes | Default `now()` |
| expiresAt | DateTime | IDX | Yes | Expiration time |
| verifiedAt | DateTime |  | No | Set after successful use |

Indexes:

- `userId, status, type`
- `expiresAt`

#### Refresh Token

Source model: `services/auth/prisma/schema.prisma` -> `RefreshToken`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| userId | String | FK | Yes | References `Auth User.id` |
| tokenHash | String | UK | Yes | Unique hash of refresh token |
| createdAt | DateTime |  | Yes | Default `now()` |
| expiresAt | DateTime | IDX | Yes | Expiration time |
| revokedAt | DateTime |  | No | Set when revoked |

Indexes:

- `userId`
- `expiresAt`

### User Service

#### User Profile

Source model: `services/user/prisma/schema.prisma` -> `User`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| authUserId | String | UK, IDX | Yes | Logical reference to auth user or Keycloak subject |
| email | String | UK | Yes | Unique profile email |
| name | String |  | Yes | User display name |
| address | String |  | No | Optional address |
| phone | String |  | No | Optional phone |
| createdAt | DateTime |  | Yes | Default `now()` |
| updatedAt | DateTime |  | Yes | Auto-updated |

Relationships:

- `User Profile 1 -> many Order` through logical `Order.userId`

### Product Service

#### Product

Source model: `services/product/prisma/schema.prisma` -> `Product`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| sku | String | UK | Yes | Unique product SKU |
| name | String |  | Yes | Product name |
| description | String |  | No | Optional description |
| price | Decimal(12,2) |  | Yes | Default `0` |
| inventoryId | String |  | No | Logical reference to inventory record |
| status | Status |  | Yes | Default `DRAFT` |
| createdAt | DateTime |  | Yes | Default `now()` |
| updatedAt | DateTime |  | Yes | Auto-updated |

Relationships:

- `Product 1 -> 0..1 Inventory` through logical `Product.inventoryId` and
  `Inventory.productId`
- `Product 1 -> many Order Item` through logical `OrderItem.productId`
- `Product 1 -> many Cart Item` through Redis cart item `productId`

### Inventory Service

#### Inventory

Source model: `services/inventory/prisma/schema.prisma` -> `Inventory`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| sku | String | UK | Yes | Unique SKU, mirrors product SKU |
| productId | String | UK | Yes | Logical reference to product |
| quantity | Int |  | Yes | Current stock quantity |
| createdAt | DateTime |  | Yes | Default `now()` |
| updatedAt | DateTime |  | Yes | Auto-updated |

Relationships:

- `Inventory 1 -> many Inventory History`
- `Inventory 1 -> many Cart Item` through Redis cart item `inventoryId`

#### Inventory History

Source model: `services/inventory/prisma/schema.prisma` -> `History`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| actionType | ActionType |  | Yes | `In` or `Out` |
| quantityChanged | Int |  | Yes | Amount moved |
| lastQuantity | Int |  | Yes | Quantity before movement |
| newQuantity | Int |  | Yes | Quantity after movement |
| inventoryId | String | FK | Yes | References `Inventory.id` |
| createdAt | DateTime |  | Yes | Default `now()` |

### Order Service

#### Order

Source model: `services/order/prisma/schema.prisma` -> `Order`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| cartSessionId | String | UK | No | Idempotency key from Redis cart session |
| userId | String | IDX | Yes | Logical authenticated user id |
| userName | String |  | Yes | Snapshot of buyer name |
| userEmail | String |  | Yes | Snapshot of buyer email |
| subtotal | Decimal(12,2) |  | Yes | Default `0` |
| tax | Decimal(12,2) |  | Yes | Default `0` |
| grandTotal | Decimal(12,2) |  | Yes | Default `0` |
| status | OrderStatus |  | Yes | Default `PENDING` |
| createdAt | DateTime |  | Yes | Default `now()` |
| updatedAt | DateTime |  | Yes | Auto-updated |

Relationships:

- `Order 1 -> many Order Item`
- `Order many -> 1 User Profile` through logical `userId`
- `Order 0..1 -> 1 Cart Session` through unique `cartSessionId`
- `Order 1 -> many Email` through order email events

#### Order Item

Source model: `services/order/prisma/schema.prisma` -> `OrderItem`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `cuid()` primary key |
| orderId | String | FK | Yes | References `Order.id` |
| productId | String |  | Yes | Logical reference to product |
| productName | String |  | Yes | Snapshot of product name |
| sku | String |  | Yes | Snapshot of product SKU |
| price | Decimal(12,2) |  | Yes | Snapshot of unit price |
| quantity | Int |  | Yes | Ordered quantity |
| total | Decimal(12,2) |  | Yes | `price * quantity` |

Relationships:

- `Order Item many -> 1 Product` through logical `productId`

### Email Service

#### Email

Source model: `services/email/prisma/schema.prisma` -> `Email`

| Field | Type | Key | Required | Notes |
| --- | --- | --- | --- | --- |
| id | String | PK | Yes | `uuid()` primary key |
| sender | String |  | Yes | Sender email |
| recipient | String | IDX | Yes | Recipient email |
| subject | String |  | Yes | Email subject |
| body | String |  | Yes | Email body |
| source | String | IDX | Yes | Event/source type |
| messageId | String |  | No | SMTP provider message id |
| response | String |  | No | SMTP provider response |
| acceptedCount | Int |  | Yes | Default `0` |
| sentAt | DateTime | IDX | Yes | Default `now()` |

Indexes:

- `recipient`
- `source`
- `sentAt`

Relationships:

- Emails are created from logical events such as order confirmation, account
  verification, and verification success.

## Redis Cart State

Cart is not stored in PostgreSQL. The cart service stores transient cart data in
Redis.

### Cart Session

Redis key pattern:

```txt
sessions:{cartSessionId}
```

Fields:

| Field | Type | Notes |
| --- | --- | --- |
| cartSessionId | String | Session id value |
| expiresAt | TTL | Controlled by Redis expiration |

### Cart Items

Redis key pattern:

```txt
cart:{cartSessionId}
```

Redis structure:

```txt
hash field: productId
hash value: JSON { inventoryId, quantity }
```

Logical fields:

| Field | Type | Notes |
| --- | --- | --- |
| cartSessionId | String | Parent cart session |
| productId | String | Logical reference to product |
| inventoryId | String | Logical reference to inventory |
| quantity | Int | Desired cart quantity |

Relationships:

- `Cart Session 1 -> many Cart Item`
- `Cart Item many -> 1 Product`
- `Cart Item many -> 1 Inventory`
- `Order.cartSessionId` keeps checkout idempotent for a cart session.

## Enums

### Role

```txt
USER
ADMIN
```

### AccountStatus

```txt
PENDING
ACTIVE
INACTIVE
SUSPENDED
```

### LoginAttempt

```txt
SUCCESS
FAILED
```

### VerificationStatus

```txt
PENDING
USED
EXPIRED
```

### VerificationCodeType

```txt
ACCOUNT_VERIFICATION
PASSWORD_RESET
EMAIL_CHANGE
PHONE_CHANGE
TWO_FACTOR_AUTH
TWO_FACTOR_AUTH_DISABLE
```

### Product Status

```txt
DRAFT
PUBLISHED
UNLISTED
```

### ActionType

```txt
In
Out
```

### OrderStatus

```txt
PENDING
CONFIRMED
SHIPPED
DELIVERED
CANCELLED
```

## Cardinality Summary

| Relationship | Cardinality | Type |
| --- | --- | --- |
| Auth User -> Login History | 1 to many | Physical FK |
| Auth User -> Verification Code | 1 to many | Physical FK |
| Auth User -> Refresh Token | 1 to many | Physical FK |
| Auth User -> User Profile | 1 to 0..1 | Logical |
| Product -> Inventory | 1 to 0..1 | Logical |
| Inventory -> Inventory History | 1 to many | Physical FK |
| User Profile -> Order | 1 to many | Logical |
| Order -> Order Item | 1 to many | Physical FK |
| Product -> Order Item | 1 to many | Logical |
| Cart Session -> Cart Item | 1 to many | Redis logical |
| Product -> Cart Item | 1 to many | Redis logical |
| Inventory -> Cart Item | 1 to many | Redis logical |
| Cart Session -> Order | 1 to 0..1 | Logical idempotency |
| Order -> Email | 1 to many | Event/logical |
| Auth User -> Email | 1 to many | Event/logical |

## Professional Diagram Recommendations

For a clean portfolio ERD, use three visual groups:

1. Identity and customer data:
   `AUTH_USER`, `USER_PROFILE`, `LOGIN_HISTORY`, `VERIFICATION_CODE`,
   `REFRESH_TOKEN`.
2. Catalog and stock:
   `PRODUCT`, `INVENTORY`, `INVENTORY_HISTORY`.
3. Checkout and communication:
   `CART_SESSION`, `CART_ITEM`, `ORDER`, `ORDER_ITEM`, `EMAIL`.

Use solid relationship lines for physical foreign keys and dashed relationship
lines for logical cross-service references. Add a small note near the diagram:

```txt
Dashed relations are cross-service logical references. Each microservice owns
its own database schema; cross-service relationships are enforced in application
logic, not by database foreign keys.
```

For the most professional result, show only key fields in the main diagram:

```txt
id, foreign keys, unique keys, status fields, timestamps, totals
```

Then keep the full field list in this document as the companion reference.
