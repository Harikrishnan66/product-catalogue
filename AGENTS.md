# Agent instructions

Product catalogue: `backend/` (Node + TypeScript + Express) and `frontend/` (React + TypeScript + Vite). Read `DECISIONS.md` before changing behaviour.

## Architecture rules

- Backend layering: `http/` -> `enquiries/` + `domain/` -> ports. `domain/` and `enquiries/` must not import from `http/` or `infrastructure/`. Only `index.ts` wires concrete implementations.
- The product data source and email provider sit behind the `ProductRepository` and `EmailSender` ports. Do not leak Fake Store field names or URLs outside `infrastructure/fakeStoreProductRepository.ts`.
- The client must never call the Fake Store API; it only calls our `/api`, and only through `frontend/src/api/client.ts`.
- Styling goes through CSS variables in `frontend/src/styles/theme.css`.

## Conventions

- TypeScript strict. Validate all external input with zod (request bodies, query params, upstream responses, env).
- Errors returned to clients use `{ error: { code, message, details? } }`; never expose internals; log them server-side.
- No secrets in the repo. New config goes in `config.ts` and `.env.example`.
- Every behaviour change needs a test. Backend: vitest + supertest with in-memory fakes (see `backend/test/helpers.ts`). Frontend: vitest + Testing Library with the stubbed fetch in `src/test/fakeApi.ts`.
- Before finishing: `npm run typecheck && npm test` in both `backend/` and `frontend/`.
- Never push to a remote unless the user explicitly asks.
