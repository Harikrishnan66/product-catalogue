# Decisions and assumptions

## Assumptions (where the acceptance criteria were unclear)

| # | Gap | Assumption |
|---|---|---|
| 1 | "I have chosen 5 products to be top rated": who chooses, and how? | The entrepreneur curates them via config (`FEATURED_PRODUCT_IDS`, ordered). If fewer than 5 are configured (or some ids no longer exist) the gap is filled with the best-rated products, so the home page always shows 5. With nothing configured it is simply the top 5 by rating. A real admin UI is out of scope. |
| 2 | "Top rated products for that category" | The 3 highest-rated products in the category (average rating, ties broken by review count). Everything else in the category is shown below as "additional products". 3 rather than a larger number because the smallest Fake Store categories ("men's clothing", "jewelery") have only 4 products; with 4 top rated there would be nothing left to show as "additional". The count is an option on `CatalogueService`. A category with 3 or fewer products has no "additional" section. |
| 3 | What does "text matching that search term" cover? | Title, description and category; case- and accent-insensitive; multi-word queries require **every** word to match (narrower results, "only see matching products"). Results are ordered by rating. Not fuzzy, no stemming. |
| 4 | Search is triggered by clicking the button | Pressing Enter in the field also submits (standard form behaviour). A blank term does nothing. Max 100 characters. |
| 5 | Enquiry form fields | Name, email, message required; phone optional. Product is sent by id; the server looks the product up itself rather than trusting client-sent details. |
| 6 | "Sales inbox will receive an email" | One email per enquiry to a single configured address, `Reply-To` set to the customer so sales can reply directly. No confirmation email to the customer. |
| 7 | What if the email fails? | The customer is **not** told "thank you": they see an error and can retry, and nothing is silently lost. The trade-off is that enquiries are lost if SMTP is down for good (see next steps: outbox/queue). |
| 8 | Currency / locale | Fake Store prices are treated as USD and formatted `en-US`. |
| 9 | Auth, accounts, ordering, i18n, admin | Not required by the criteria, not built. |

## Requirements dropped or simplified

- **No persistence:** enquiries are emailed, not stored. The brief only requires the email; a database would add setup time and a second thing to run. Trade-off: no history/audit and no retry (next steps).
- **No pagination:** Fake Store only has 20 products. The repository port returns the full list and filtering/search happens in memory. This is the first thing to revisit with a real data source (push search/paging down into the repository).
- **Minimal visual design:** the creative work is still in progress, so styling is intentionally plain and confined to design tokens in `frontend/src/styles/theme.css` plus `app.css`.
- **Client-side state is minimal** (a small `useAsync` hook rather than a data-fetching library). Adding React Query/SWR later is a drop-in change inside the pages.
- **No end-to-end browser tests.** Backend API tests and frontend component tests cover the critical path; see next steps.

## How the design supports growth beyond the PoC

The three things the brief says will change are each behind a boundary:

1. **Product data source** (`ProductRepository` port). The Fake Store adapter validates and maps upstream data into our own `Product` model (anti-corruption layer). A `CachedProductRepository` decorator adds caching without the adapter knowing. To move to a database or CMS you write one new class and change one line in `index.ts`. Services, HTTP layer and client are untouched. The client never sees upstream shapes or URLs (except image URLs, which are data).
2. **Email provider** (`EmailSender` port). SMTP via nodemailer works for Mailpit now and Amazon SES (SMTP interface) later through config only. A different provider (SES API, SendGrid) is a new adapter.
3. **Look and feel.** Design tokens in `theme.css`; components are small and presentational; all data access is in `api/` and pages, so a redesign or a move to another client (e.g. mobile) reuses the same backend API.

Other structural choices:

- Business rules (featured/category/search) live in `domain/` with no HTTP or I/O, so they are unit-tested in isolation and reusable.
- One composition root (`index.ts`); everything else receives its dependencies, which is what makes the API tests run with in-memory fakes.
- Config is validated at startup and fails fast with a readable message.
- Stateless backend, 12-factor config, separate container per tier: deploys as-is to AWS (ECS/Fargate or App Runner behind an ALB, static client on S3+CloudFront or the nginx image, SES for mail). The in-memory cache is per-instance and is the one thing to swap for ElastiCache when running several instances.
- The browser only talks to one origin (`/api` proxied by Vite in dev and nginx in Docker), so there is no CORS configuration to get wrong.

## Security basics

- Input validated with zod at the API boundary (types, lengths, email, phone charset); body size capped at 16 KB.
- Control characters stripped from single-line fields so a name cannot inject mail headers; covered by a test.
- `helmet` headers, `x-powered-by` disabled, per-IP rate limit on `POST /api/enquiries` (10/min; needs `TRUST_PROXY=1` behind a proxy, which Compose sets).
- Upstream responses are schema-validated; product ids are validated before being put in a URL.
- Internal errors are logged server-side and never returned to clients.
- React escapes all rendered values; no `dangerouslySetInnerHTML`.
- No secrets in the repo; `.env` is git-ignored and `.env.example` documents everything.
- Known gap: no CAPTCHA / bot protection on the enquiry form beyond the rate limit.

## What I would do next with another day

1. Persist enquiries (Postgres/DynamoDB) and send email from an outbox/queue with retries, so an SMTP outage never loses a lead; add a confirmation email to the customer.
2. Playwright end-to-end test of the golden path against Compose (browse, search, enquire, assert on Mailpit's API); add a contract test against the real Fake Store in a scheduled CI job.
3. CI (typecheck, tests, Docker build) and a `terraform`/CDK sketch for ECS + SES.
4. A real admin path for choosing featured products; push search and pagination into the repository for larger catalogues (and a search index if it grows).
5. Structured logging with request ids, basic metrics, and a readiness check that includes the product source.
6. Accessibility pass (focus management after submit, contrast once branding lands) and image fallbacks.
7. CAPTCHA or similar on the enquiry form.
