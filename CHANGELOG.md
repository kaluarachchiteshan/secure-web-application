# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/) and the project uses [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-12-29

### Added
- Layered backend (`src/` config, controllers, services, validators, routes) with zod validation and pino logging
- Forgot/reset password, change password, logout-everywhere, account lockout
- Hashed developer API keys with usage tracking
- Scanner checks: TLS protocol version, HTTP→HTTPS redirect, Permissions-Policy, cookie flags; grades A+–F
- SSRF protection with DNS-rebinding defence
- Per-website scan schedules, scheduler worker pool
- Alert de-duplication, auto-resolution, score-regression alerts, bulk actions
- Public quick scan endpoint, multi-page PDF reports, CSV history export
- OpenAPI docs (`/api/docs`), Docker images, docker-compose, nginx config
- Test suite (Vitest + Supertest + mongodb-memory-server), ESLint, GitHub Actions CI, CodeQL, Dependabot
- Frontend: lazy routes, error boundary, password strength meter, score trend charts, alert pagination

### Changed
- **Breaking:** REST routes reorganised (see `docs/API.md`)
- Dashboard shows only real data

### Fixed
- Database was wiped on every server start
- Anyone could reset any account's password or register as admin
- Missing ownership checks on websites, scans, alerts and reports
- Report downloads failed because links did not send the auth token
- Frontend build error in the website details page
- Frontend imported a file from the backend folder

### Removed
- Mock/in-memory fallbacks that returned fake data when the database was unavailable
