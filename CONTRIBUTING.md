# Contributing

Thanks for helping improve SecureWeb!

## Workflow

1. Create a branch from `main`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>` or `chore/<topic>`.
2. Make your change with tests.
3. Run the checks:
   ```bash
   npm run lint
   npm test
   ```
4. Commit using [Conventional Commits](https://www.conventionalcommits.org/), e.g.
   `feat(scanner): detect missing COOP header` or `fix(auth): handle expired reset tokens`.
5. Open a pull request and fill in the template. CI must pass before merging.

## Code style

- ES modules, 2-space indentation, single quotes (see `.editorconfig`).
- Backend: keep HTTP concerns in controllers, business logic in `services/`, request validation in `validators/schemas.js`.
- Throw `ApiError` for expected failures; never send stack traces in production.
- Scope every user-owned query with `ownerFilter` (or `userId`) – never trust IDs from the client.
- Frontend: call the API only through `src/services/api.js`.

## Tests

- Backend: `backend/tests/unit` (pure functions) and `backend/tests/integration` (Supertest against an in-memory MongoDB). Network scans are mocked.
- Frontend: Vitest for `src/lib` utilities.
