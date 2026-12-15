# Product Catalogue (PoC foundation)

A product catalogue where customers browse, search and submit an enquiry about a product. Built as the foundation for a real product, not a throwaway prototype.

| Layer | Choice |
|---|---|
| Client | React 19 + TypeScript (Vite) |
| Backend | Node.js 22 + TypeScript (Express 5) |
| Product data | [Fake Store API](https://fakestoreapi.com), reached **only** through the backend |
| Email | SMTP (Mailpit locally, any SMTP provider such as Amazon SES later) |

**Why these:** one language (TypeScript) across client and server keeps the API contract easy to share and review; React and Node are widely staffed options for the team that will grow this. Express is deliberately boring and small. See [DECISIONS.md](DECISIONS.md) for the full reasoning.

## Run it (Docker)

Requires Docker with Compose.

```bash
docker compose up --build
```

| What | URL |
|---|---|
| Web app | http://localhost:8080 |
| Mailbox (see enquiry emails) | http://localhost:8025 |
| API health | http://localhost:4000/health |

No `.env` file is required. To change configuration (sales inbox address, featured products, SMTP provider), copy the example and edit it:

```bash
cp .env.example .env
```

Try it: open the app, click a product, press **Enquire**, submit the form, then open the Mailpit UI to see the email "delivered" to the sales inbox. Nothing is sent to the outside world.

> Behind a corporate proxy that intercepts TLS, `npm ci` inside the Docker build can fail with `SELF_SIGNED_CERT_IN_CHAIN`. Build on a normal network, or use the non-Docker route below with `NODE_USE_SYSTEM_CA=1`.

## Run it without Docker

Requires Node 20+ (22 recommended). Two terminals, plus an SMTP sink if you want to test enquiries (e.g. `docker run -p 1025:1025 -p 8025:8025 axllent/mailpit`).

```bash
# terminal 1: API on :4000
cd backend
cp ../.env.example .env
npm install
npm run dev

# terminal 2: web app on :5173 (proxies /api to :4000)
cd frontend
npm install
npm run dev
```

## Tests and checks

```bash
cd backend  && npm test && npm run typecheck   # domain, API, data source, config
cd frontend && npm test && npm run typecheck   # UI flows: home, category, search, product, enquiry
```

## API

| Method & path | Purpose |
|---|---|
| `GET /api/products/featured` | The 5 home page "top rated" products |
| `GET /api/categories` | Category names |
| `GET /api/categories/:name` | `{ category, topRated[], others[] }` |
| `GET /api/products?q=term` | Products matching the search term |
| `GET /api/products/:id` | Product details |
| `POST /api/enquiries` | Body: `productId, name, email, phone?, message`. Emails the sales inbox, returns `201` |
| `GET /health` | Liveness |

Errors are always `{ "error": { "code", "message", "details?" } }`.

## Configuration

All configuration is environment variables, documented in [`.env.example`](.env.example). No secrets are committed. The only value you may want to change is `SALES_INBOX_EMAIL`.

"Top rated" featured products are curated with `FEATURED_PRODUCT_IDS` (see assumptions in DECISIONS.md).

## Project layout

```
backend/src
  domain/          Product model, CatalogueService (featured / category / search rules), ProductRepository port
  enquiries/       Enquiry validation, EnquiryService, EmailSender port
  infrastructure/  Adapters: Fake Store repository, in-memory cache, SMTP sender
  http/            Express app: routes, error mapping, security middleware
  config.ts        Validated environment configuration
  index.ts         Composition root (the only place that picks implementations)
frontend/src
  api/             Typed client for our backend (the only place that calls fetch)
  pages/ components/ hooks/
  styles/theme.css Design tokens, change look and feel here
```

## More documentation

- [DECISIONS.md](DECISIONS.md): assumptions, cuts, how it grows, next steps
- [AI_USAGE.md](AI_USAGE.md): how AI tools were used, and time spent
