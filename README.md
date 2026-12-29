# SecureWeb

[![CI](https://github.com/kaluarachchiteshan/secure-web-application/actions/workflows/ci.yml/badge.svg)](https://github.com/kaluarachchiteshan/secure-web-application/actions/workflows/ci.yml)
[![CodeQL](https://github.com/kaluarachchiteshan/secure-web-application/actions/workflows/codeql.yml/badge.svg)](https://github.com/kaluarachchiteshan/secure-web-application/actions/workflows/codeql.yml)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![Stack](https://img.shields.io/badge/stack-MongoDB%20%C2%B7%20Express%20%C2%B7%20React%20%C2%B7%20Node-0ea5e9)

SecureWeb is a web application security monitoring platform built on the MERN stack. Register the websites you own, scan them on demand or on a schedule, track their security score over time, get de-duplicated alerts when something breaks, and export PDF/CSV audit reports.

## Features

| Area | What it does |
| --- | --- |
| **Security scanner** | TLS certificate validity, expiry and protocol version · HTTP→HTTPS redirect · HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy · cookie `Secure`/`HttpOnly`/`SameSite` flags · server/technology disclosure · SPF & DMARC records · exposed database/admin ports · availability |
| **Scoring** | Weighted 0–100 score, A+…F grade and risk level per scan |
| **Scheduling** | Per-website interval (manual, hourly, daily, weekly, monthly) with bounded concurrency |
| **Alerts** | Raised from scan results, de-duplicated across scans, automatically resolved once fixed; score-regression alerts |
| **Dashboard** | Average score, severity breakdown, per-site scores and 30-day trend |
| **Reports** | Multi-page PDF audit and CSV export (scan history + findings) |
| **Public tools** | Anonymous quick scan (rate-limited, not stored, no port probing) and embeddable SVG score badge |
| **Knowledge Center** | OWASP-aligned articles with vulnerable/secure code examples; copy-paste remediation snippets for nginx, Apache, Express and Cloudflare |
| **Developer API** | REST API with OpenAPI docs at `/api/docs`; personal API keys (`X-API-Key`) for CI/CD |
| **Administration** | Platform analytics, system status, user role management |

## Security design

- **Authentication** – bcrypt (12 rounds), JWT with issuer/audience, token versioning so password changes, role changes and "sign out everywhere" revoke existing tokens
- **Brute-force protection** – account lockout after 5 failed logins and strict rate limits on auth endpoints
- **Password reset** – single-use random tokens, stored as SHA-256 hashes, 30-minute expiry, no user enumeration
- **API keys** – random 256-bit keys, only the SHA-256 hash is stored, shown once
- **Authorization** – every website, scan, alert and report query is scoped to its owner (no IDOR); admin-only routes; users cannot self-assign roles
- **Input validation** – zod schemas for body, query and params; unknown fields stripped; regex input escaped
- **SSRF protection** – the scanner refuses loopback, private, link-local, CGNAT and reserved ranges and re-checks every DNS resolution at connect time (DNS-rebinding safe), including redirects
- **HTTP hardening** – Helmet with a strict CSP, CORS allow-list, compression, body size limits, request IDs, structured logs with secret redaction
- **Reports** – CSV formula-injection neutralisation
- **Supply chain** – CI runs lint, tests, `npm audit`, CodeQL and Dependabot

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## Architecture

```mermaid
flowchart LR
  Browser[React SPA<br/>Vite + Tailwind] -->|/api| Nginx
  Nginx -->|reverse proxy| API[Express API]
  API --> Mongo[(MongoDB)]
  API --> Scanner[Scanner engine<br/>TLS · HTTP · DNS · TCP]
  Scheduler[Scheduler] --> Scanner
  Scanner -->|SSRF-guarded| Internet((Target websites))
```

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
SecureWeb/
├── backend/                 Express REST API
│   ├── src/
│   │   ├── config/          env validation, logger, database
│   │   ├── controllers/     HTTP handlers
│   │   ├── docs/            OpenAPI specification
│   │   ├── middleware/      auth, validation, rate limiting, errors
│   │   ├── models/          Mongoose schemas + indexes
│   │   ├── routes/          route table
│   │   ├── seed/            knowledge base + demo seed script
│   │   ├── services/        scanner engine, scans, alerts, reports, scheduler, auth
│   │   ├── utils/           helpers, constants, ApiError
│   │   ├── validators/      zod request schemas
│   │   ├── app.js           Express app factory
│   │   └── server.js        bootstrap + graceful shutdown
│   ├── tests/               Vitest unit + Supertest integration tests
│   └── Dockerfile
├── frontend/                React 18 + Vite SPA
│   ├── src/
│   │   ├── components/      shared UI
│   │   ├── context/         auth + toast providers
│   │   ├── layouts/         app shell
│   │   ├── lib/             password policy, remediation snippets
│   │   ├── pages/           route pages (lazy-loaded)
│   │   └── services/api.js  API client
│   ├── nginx.conf
│   └── Dockerfile
├── docs/                    architecture and API reference
├── .github/                 CI, CodeQL, Dependabot, templates
└── docker-compose.yml       MongoDB + API + frontend
```

## Getting started

### Option A – Docker (recommended)

```bash
cp .env.example .env        # set JWT_SECRET (and optionally ADMIN_EMAIL / ADMIN_PASSWORD)
docker compose up -d --build
```

Open http://localhost:8080. If you set `ADMIN_EMAIL`/`ADMIN_PASSWORD`, that admin account is created on first start.

### Option B – Local development

Prerequisites: Node.js 20+ and MongoDB 6+ (local or Atlas).

```bash
npm run install:all
cp backend/.env.example backend/.env     # set MONGODB_URI and JWT_SECRET
npm run seed                             # optional: demo accounts + sample websites
npm run dev                              # API on :5000, web on :3000
```

Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Demo accounts created by `npm run seed` (development only):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@secureweb.local` | `Admin@12345` |
| User | `user@secureweb.local` | `User@12345` |

`npm run seed` never deletes data. `npm run seed:reset --prefix backend` wipes the database first and refuses to run in production.

### Single-process production build

```bash
npm run build                          # builds frontend/dist
SERVE_CLIENT=true NODE_ENV=production npm start
```

## Configuration

All backend settings are validated at start-up; see [`backend/.env.example`](backend/.env.example).

| Variable | Default | Description |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/secureweb` | MongoDB connection string |
| `JWT_SECRET` | — (required, ≥32 chars) | Token signing secret |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated allowed origins |
| `TRUST_PROXY` | `0` | Number of proxies in front of the API |
| `SCHEDULER_ENABLED` | `true` | Run scheduled scans |
| `SCHEDULER_INTERVAL_MINUTES` | `15` | How often due websites are checked |
| `SCHEDULER_CONCURRENCY` | `2` | Parallel scheduled scans |
| `ALLOW_PRIVATE_TARGETS` | `false` | Allow scanning private networks (dev only, refused in production) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | — | Bootstrap admin if none exists |
| `SERVE_CLIENT` | `false` | Serve `frontend/dist` from the API |

## API

Interactive documentation is served at **`/api/docs`** (OpenAPI JSON at `/api/docs.json`). A summary is in [docs/API.md](docs/API.md).

```bash
# Trigger a scan from CI with a personal API key
curl -X POST https://your-host/api/scans \
  -H "X-API-Key: sw_..." -H "Content-Type: application/json" \
  -d '{"websiteId":"<id>"}'
```

## Testing

```bash
npm test          # backend (Vitest + Supertest + in-memory MongoDB) and frontend
npm run lint
```

The backend suite covers authentication, lockout, password reset, API keys, ownership checks, scans, alert de-duplication/auto-resolution, reports, admin safeguards, SSRF guard and scoring.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).
