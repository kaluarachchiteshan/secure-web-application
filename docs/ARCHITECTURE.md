# Architecture

## Overview

SecureWeb is split into a stateless Express API, a React single-page application and MongoDB. In Docker the SPA is served by nginx, which also reverse-proxies `/api` to the API so the browser only ever talks to one origin.

```mermaid
flowchart TB
  subgraph Client
    SPA[React SPA]
  end
  subgraph Edge
    NGINX[nginx<br/>static files + /api proxy + security headers]
  end
  subgraph API[Express API]
    MW[helmet · cors · rate limit · pino-http]
    R[routes] --> V[zod validation] --> C[controllers] --> S[services]
    S --> M[Mongoose models]
    SCH[scheduler] --> SS[scan.service]
    S --> SS
    SS --> ENG[scanner engine]
    SS --> AS[alert.service]
  end
  DB[(MongoDB)]
  SPA --> NGINX --> MW --> R
  M --> DB
```

## Request lifecycle

1. `pino-http` assigns/propagates an `X-Request-Id` and logs the request (secrets redacted).
2. Helmet, CORS and the global rate limiter run.
3. Route-level middleware: optional stricter rate limiter → `authenticate` (JWT or API key) → `requireRole` → `validate` (zod).
4. The controller calls services; ownership is enforced with `ownerFilter`, so resources of other users return **404** (existence is not leaked).
5. Errors are thrown as `ApiError` and normalised by the error middleware (Mongoose cast/validation errors, duplicate keys, malformed JSON) into `{ success: false, message, errors?, requestId }`.

## Scanner engine (`backend/src/services/scanner`)

| Module | Responsibility |
| --- | --- |
| `targetGuard.js` | SSRF guard: rejects private/reserved IPv4/IPv6 ranges and provides a `lookup` hook that re-validates every DNS answer at connect time |
| `probes.js` | TLS handshake inspection, HTTP fetch with validated redirects, HTTP→HTTPS redirect check, SPF/DMARC/MX lookup, TCP port probe |
| `findings.js` | Catalogue of findings with stable IDs, severity and remediation text |
| `scoring.js` | Severity weights (Critical 25, High 15, Medium 8, Low 3), grade and risk level |
| `index.js` | Orchestrates probes in parallel and assembles the result |

`scan.service.js` persists results, updates the website summary and prevents concurrent scans of the same site. `alert.service.js` maps findings to alert conditions, updates existing active alerts instead of duplicating them, and auto-resolves alerts whose condition disappeared.

## Scheduler

Every `SCHEDULER_INTERVAL_MINUTES` the scheduler queries websites whose `scanInterval` has elapsed (`lastScannedAt` index), then scans them through a small worker pool (`SCHEDULER_CONCURRENCY`). A re-entrancy flag prevents overlapping ticks. For multi-instance deployments run the scheduler on a single instance (`SCHEDULER_ENABLED=false` elsewhere).

## Data model

```mermaid
erDiagram
  USER ||--o{ WEBSITE : owns
  WEBSITE ||--o{ SCAN_RESULT : has
  WEBSITE ||--o{ ALERT : raises
  USER {
    string email UK
    string role
    number tokenVersion
    string apiKeyHash
  }
  WEBSITE {
    ObjectId userId
    string websiteURL
    string scanInterval
    number lastSecurityScore
  }
  SCAN_RESULT {
    ObjectId websiteId
    number securityScore
    string grade
    array vulnerabilities
  }
  ALERT {
    ObjectId websiteId
    string alertType
    string status
    number occurrences
  }
```

Key indexes: `users.email` (unique), `websites (userId, websiteURL)` (unique), `scanresults (websiteId, scanDate)`, `alerts (websiteId, alertType, status)`.

## Frontend

- Routes are lazy-loaded; vendor and chart code are split into separate chunks.
- `services/api.js` is the only place that knows the API shape; a 401 on an authenticated request emits an event that `AuthContext` turns into a sign-out.
- Reports are downloaded through authenticated blob requests, not plain links.
