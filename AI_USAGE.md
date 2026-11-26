# AI usage notes

## Tools and models

- Cursor agent mode. The agent generated the plan, code, tests and docs.
- Model: Claude Haiku 5.5 (as reported by the author).

## Agent instruction files (committed)

- [`AGENTS.md`](AGENTS.md): architecture rules (layering, ports, client never calls Fake Store), conventions, definition of done, "never push without being asked".
- [`.cursor/rules/catalogue.mdc`](.cursor/rules/catalogue.mdc): always-applied summary pointing at `AGENTS.md`.

## Plan / spec

The brief PDF was used directly as the spec. The plan the agent worked to:

1. Backend first, domain-driven: `Product` model + `ProductRepository` and `EmailSender` ports; `CatalogueService` holding the featured / category / search rules; adapters in `infrastructure/`; thin Express layer.
2. Test the rules and API with in-memory fakes before touching the real Fake Store API.
3. React client that only calls our `/api`, with styling isolated to design tokens.
4. Docker Compose with Mailpit (free, local SMTP sink) so the enquiry email can be seen without any account.
5. Docs: README, DECISIONS, this file.

## Key prompts

These are the author's own messages to the agent in this session, in order:

1. "Read this pdf and use this folder to achieve this. Note: Dont push the changes to any repository." This set the scope (build in the existing folder) and the main constraint (no pushes). The workspace already had an empty `backend/src/{http,enquiries,infrastructure,domain}` skeleton, and the agent kept those folder names as the architecture boundaries.
2. "all covered ?" This asked for a checklist against the brief. The answer showed the remaining gaps: Docker not run, no browser check, no PR, and the author's own sections still to write.
3. "please complete at all, dont draft or dont push." This pushed the agent to finish the browser check and fix what it found, instead of stopping at a plan. It also set the rule that nothing gets committed or pushed without a clear instruction.
4. "what do you mean [AI_USAGE.md TODOs]". This challenged a vague claim in the docs and led to the TODO items being stated precisely.
5. "can you do for me both" and then "from my side end whatever need to add...". This handed over the remaining write-up and the Docker verification, and asked for the GitHub upload as the last step.

## Manual work by the author

The author did these steps by hand. No source code was written or edited by hand:

- Set the scope and the no-push rule before the build started.
- Asked for a checklist against the brief, which surfaced the gaps still open.
- Required the browser check and the Docker check instead of accepting a plan.
- Challenged the vague TODO wording in these docs and asked for the decisions section to be reworded in the author's own terms.
- Reviewed the documentation and the check results before deciding to upload.
- Decided the work was complete and asked for the GitHub upload.

## Decisions made with AI help

- **Featured products.** The brief says "5 products chosen to be top rated" but does not say who chooses them. The agent proposed config-curated ids (`FEATURED_PRODUCT_IDS`) with a best-rated fallback, rather than hard-coding the top 5 by rating. See DECISIONS.md #1.
- **Enquiry failure.** The customer sees "Thank you" only after the email provider accepts the message. If sending fails, they see an error and can retry. Backend and frontend tests cover both cases.
- **TLS on the corporate network.** `npm install` failed with `SELF_SIGNED_CERT_IN_CHAIN`. The agent did not disable TLS verification. It used Node's system certificate store (`NODE_USE_SYSTEM_CA=1`) for local installs. This is a local machine issue, not part of the solution.

## Where the AI got something wrong and how it was caught

- **TypeScript config:** the backend `tsconfig.json` first used `moduleResolution: "Node"`. The installed TypeScript 7 rejected it (`TS5108: moduleResolution=node10 has been removed`). Caught by `npm run typecheck`; fixed with `Node16`.
- **Dropped documentation:** a chained shell command failed on `mkdir .cursor` (sandbox) and silently skipped writing the README. Caught by listing the directory afterwards; file re-created.
- **Arbitrary "top rated" defaults:** the first example `FEATURED_PRODUCT_IDS` (`1,3,5,9,12`) were guessed, not chosen from data. The browser walkthrough showed a 3.3-rated product under a "Top rated" heading. Fixed by reading the live ratings and using `12,11,3,18,5` (the five highest at the time of writing).
- **Category page could show no "additional products":** the brief says a category page shows top rated products AND additional products. The agent made the top-rated count 4, but Fake Store's "men's clothing" and "jewelery" categories have exactly 4 products, so those two pages would never show any additional products. Caught when the project was compared against the brief line by line, using live category counts. Fixed by lowering the default to 3, adding a test with a 4-product category, and updating DECISIONS.md #2.
- **Stale backend address in nginx:** the web container cached the backend's container IP at startup. After the backend container was recreated, every `/api` call returned 502 until the web container was restarted. Caught when the Docker stack was tested by restarting the backend alone. Fixed in `frontend/nginx.conf` by resolving `backend` through Docker's DNS on each request. The fixed config was re-tested with a backend restart and returned 200.
- **Docker build in this environment:** `docker compose up --build` fails here at `npm ci` inside the containers with `SELF_SIGNED_CERT_IN_CHAIN`. The corporate network intercepts TLS, and the containers don't trust its certificate. This is environmental. TLS verification was not disabled and the corporate certificate was not added to the image. See "Verification performed" for how the stack was checked.

## Verification performed

- Backend: 40 vitest tests (domain rules, HTTP API, Fake Store adapter + cache, config), `tsc` typecheck and production build.
- Frontend: 11 Testing Library tests (home, category, search, product, enquiry success/validation/failure), typecheck and Vite production build.
- Manual: live API calls for featured, categories, search, product, unknown product; an enquiry POST produced a correctly formed email at a local SMTP listener; invalid input returned field errors.
- Browser walkthrough (Vite dev server + built API, real Fake Store data): home page showed 5 featured products; clicking Search with "backpack" showed only the matching product; the category page showed top rated plus "More in electronics"; the product page's Enquire form submitted and showed "Thank you!", and the email arrived at a local SMTP listener.
- Docker stack: `docker compose config` is valid. `docker compose up` was run with the repo's own `docker-compose.yml`, `Dockerfile`s and `nginx.conf`, with two changes that exist only in a scratch copy outside the repo:
  - The `npm ci` steps were replaced by copying in the host-built `node_modules`, `dist` and frontend build output, because `npm ci` can't run inside the containers on this network.
  - The live Fake Store API was replaced by a container serving a snapshot of its real responses, captured on the host, because the containers can't reach it through this network's TLS interception.
- Checked through `http://localhost:8080` (web container): home page and deep links served; featured, categories, category listing, search and product endpoints returned the expected data; unknown product returned 404; a valid enquiry returned 201 and a missing-field enquiry returned field errors; the enquiry email arrived in Mailpit with the sales inbox as recipient and the customer as Reply-To; the home page rendered in a browser with the configured top-rated products.
- Not verified: `npm ci` inside the Docker build and the live Fake Store API from inside containers. Both need a normal network. Run `docker compose up --build` once on one to confirm.

## Time spent

- Approximate elapsed window: about 10:30 AM to 5:00 PM on 26 Nov 2026, with breaks in between.
- Estimated active work: roughly 2.5 hours in total, split approximately as:
  - Planning, about 20 minutes: reading the brief, setting scope, and deciding the assumptions.
  - Building, about 60 minutes: the agent writing the backend, frontend, Docker setup and docs, including npm install waits.
  - Testing, about 30 minutes: unit and API tests, the browser walkthrough, and the Docker checks.
  - Reviewing, about 40 minutes: reviewing the docs and results, challenging the AI's claims, and comparing the project against the brief line by line.
- These figures are approximate. Time was a mix of the author's own work and AI-assisted work, and the AI portions ran in parallel with the author reviewing.
