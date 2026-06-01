# System Workflow

This document explains the end-to-end workflow of the e-commerce microservice
system: how the stack starts, how requests enter through Kong, how identity is
validated, how cart and checkout work, and how async events move through
RabbitMQ.

## 1. Local Startup Workflow

Run the full local system with:

```bash
npm run start:local
```

The startup script runs:

```bash
docker compose up -d --build
./infra/kong/setup.sh
```

Step by step:

1. Docker builds the service images.
2. Docker Compose starts infrastructure containers:
   PostgreSQL, Redis Stack, RabbitMQ, Keycloak, Kong, MailHog, PgAdmin, and
   RedisInsight.
3. Docker Compose starts application services:
   auth, user, product, inventory, cart, order, and email.
4. Kong migrations prepare Kong's database.
5. The Kong setup script waits for Kong Admin API.
6. The setup script registers Kong services, routes, and global plugins.
7. The public API becomes available at `http://localhost:8000`.

## 2. Public Request Workflow

All public API traffic should enter through Kong:

```txt
Client / Postman / Frontend
        |
        v
Kong Gateway :8000
        |
        v
Private service inside Docker network
```

Kong routes requests by path:

```txt
/auth        -> Auth Service
/users       -> User Service
/products    -> Product Service
/inventories -> Inventory Service
/cart        -> Cart Service
/orders      -> Order Service
/emails      -> Email Service
```

Kong also applies gateway policies:

- CORS handling.
- Rate limiting.
- Removal of spoofed identity headers.
- Injection of the internal gateway secret before forwarding requests.

The services are not published directly to the host machine. They are reachable
by Kong and sibling containers inside the Docker network.

## 3. Authentication Workflow

Keycloak is the primary identity provider for the local environment.

```txt
Client -> Keycloak -> access token
Client -> Kong -> protected service
Protected service -> Keycloak JWKS -> token validation
```

Step by step:

1. The client requests an access token from Keycloak.
2. Keycloak issues an RS256 JWT for the `ecommerce` realm.
3. The client sends the token to protected APIs:

```txt
Authorization: Bearer <access-token>
```

4. Kong forwards the request to the correct service.
5. The service validates the token issuer, audience, signature, and claims
   against the Keycloak JWKS endpoint.
6. The service derives the authenticated user from the token claims.

Kong does not terminate OpenID Connect in this local open-source setup. Token
validation happens inside the protected services.

## 4. Product And Inventory Workflow

Product and inventory are separate services.

```txt
Client -> Kong -> Product Service
Product Service -> Inventory Service
Product Service -> Product DB
Inventory Service -> Inventory DB
```

Typical product creation flow:

1. An authorized user creates a product through `/products`.
2. Product Service stores product details such as SKU, name, description, price,
   and status.
3. Product Service calls Inventory Service to create or connect the inventory
   record for that product and SKU.
4. Inventory Service stores current stock quantity.
5. Inventory changes are recorded in inventory history.

Product and inventory data are related through logical cross-service references:

```txt
Product.id       -> Inventory.productId
Product.sku      -> Inventory.sku
Product.inventoryId -> Inventory.id
```

These are application-level relationships, not database-level foreign keys,
because each service owns its own data.

## 5. Cart Workflow

Cart Service stores cart state in Redis, not PostgreSQL.

```txt
Client -> Kong -> Cart Service -> Redis
Cart Service -> Inventory Service
```

Add-to-cart flow:

1. The client calls `/cart/add-to-cart`.
2. If the request does not include a cart session id, Cart Service creates one.
3. Cart Service returns the session id in:

```txt
X-Cart-Session-Id: <cart-session-id>
```

4. The client sends the same `X-Cart-Session-Id` in later cart requests.
5. Cart Service stores items in Redis using:

```txt
sessions:{cartSessionId}
cart:{cartSessionId}
```

6. When an item is added or removed, Cart Service calls Inventory Service to
   reserve or release stock.

Cart item structure:

```txt
productId
inventoryId
quantity
```

## 6. Checkout Workflow

Checkout is handled by Order Service.

```txt
Client -> Kong -> Order Service
Order Service -> Cart Service
Order Service -> Product Service
Order Service -> Order DB
Order Service -> RabbitMQ
```

Step by step:

1. The client sends a checkout request to `/orders/checkout`.
2. The request includes the cart session id.
3. Order Service checks whether an order already exists for that
   `cartSessionId`.
4. If an order already exists, Order Service returns the existing order. This
   keeps checkout idempotent.
5. If no order exists, Order Service reads cart items from Cart Service.
6. Order Service validates product details through Product Service.
7. Order Service calculates subtotal, tax, and grand total.
8. Order Service stores the order and order items in its database.
9. Order Service publishes async events to RabbitMQ:
   order confirmation email and cart clear request.

The order stores snapshots of user and product data:

```txt
userName
userEmail
productName
sku
price
quantity
total
```

This keeps the order record stable even if product or user details change later.

## 7. Async Messaging Workflow

RabbitMQ connects services through asynchronous events.

```txt
Auth Service  -> RabbitMQ -> Email Service
Order Service -> RabbitMQ -> Email Service
Order Service -> RabbitMQ -> Cart Service
Cart Service  -> RabbitMQ -> related cart events
```

Main async workflows:

- Auth publishes verification email events.
- Auth publishes verification success email events.
- Order publishes order confirmation email events.
- Order publishes cart clear request events after checkout.
- Email consumes email events and sends messages through MailHog locally.
- Cart consumes clear-cart events and removes finalized cart data.

Consumers use durable queues, retry behavior, and DLQs so failed messages do not
block normal processing forever.

## 8. Email Workflow

Email Service handles email delivery and logging.

```txt
RabbitMQ -> Email Service -> MailHog SMTP -> MailHog UI
```

Step by step:

1. A service publishes an email-related event to RabbitMQ.
2. Email Service consumes the event.
3. Email Service sends the email through MailHog SMTP in local development.
4. Email Service stores delivery metadata in its database.
5. The email can be reviewed in MailHog:

```txt
http://localhost:8025
```

## 9. Health And Verification Workflow

Before showcasing the project, run the main verification command:

```bash
npm run verify
```

This runs:

```txt
build all services
run all service tests
validate Docker Compose config
```

After starting the stack, run full-stack smoke checks:

```bash
./scripts/smoke-health.sh
npm run smoke:keycloak
```

The smoke checks verify:

- Kong routes are configured.
- Services respond through the public gateway.
- Keycloak can issue tokens.
- Protected APIs accept valid Keycloak tokens.
- The main profile, product, cart, and checkout path works end to end.

## 10. Observability Workflow

Every service emits structured JSON logs.

Each HTTP response includes:

```txt
X-Request-Id
```

Clients can also send `X-Request-Id` to correlate logs across services. This is
useful when following a request from Kong to a service and through async
processing.

Operational tools:

```txt
Kong Manager:  http://127.0.0.1:8002
Keycloak:      http://localhost:8080
PgAdmin:       http://localhost:5050
RabbitMQ UI:   http://localhost:15672
MailHog:       http://localhost:8025
RedisInsight:  http://localhost:8011
```

## 11. End-To-End Demo Workflow

For a portfolio video or manual demo:

1. Show the architecture and explain Kong, Keycloak, services, databases,
   Redis, RabbitMQ, and MailHog.
2. Start the system with `npm run start:local`.
3. Show containers running in Docker.
4. Get a Keycloak access token.
5. Browse or create products through Kong.
6. Add a product to cart and keep `X-Cart-Session-Id`.
7. Checkout the cart through Order Service.
8. Show the order response.
9. Open MailHog and show the order email.
10. Run or show `npm run verify` and smoke checks.

This demonstrates the complete business and infrastructure workflow without
requiring a hosted deployment.
