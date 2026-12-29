# API reference

Base URL: `/api`. Full interactive documentation: **`/api/docs`**.

Authenticate with `Authorization: Bearer <token>` (from login/register) or `X-API-Key: sw_...`.
Errors use the shape `{ "success": false, "message": "...", "errors": [{ "field", "message" }], "requestId": "..." }`.
List endpoints accept `page` and `limit` (max 100) and return `page`, `limit`, `total`, `pages`.

## Auth

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | – | `{ name, email, password }` → `{ user, token }` |
| POST | `/auth/login` | – | `{ email, password }` → `{ user, token }`; 423 when locked |
| POST | `/auth/forgot-password` | – | `{ email }`; always 200 |
| POST | `/auth/reset-password` | – | `{ token, newPassword }` |
| GET / PATCH | `/auth/profile` | ✔ | read / update `{ name }` |
| POST | `/auth/change-password` | ✔ | `{ currentPassword, newPassword }` → new token |
| POST | `/auth/logout-all` | ✔ | revoke all tokens |
| POST / DELETE | `/auth/api-key` | ✔ | generate (returned once) / revoke |

## Websites

| Method | Path | Description |
| --- | --- | --- |
| GET | `/websites?search&risk&sort` | list own websites |
| POST | `/websites` | `{ websiteName, websiteURL, description?, scanInterval? }` |
| GET / PATCH / DELETE | `/websites/:id` | read / update / delete (cascades scans + alerts) |
| GET | `/websites/:id/badge.svg` | public score badge |

## Scans

| Method | Path | Description |
| --- | --- | --- |
| POST | `/scans` | `{ websiteId }` – full scan, stored; 409 if already running |
| POST | `/scans/quick` | `{ url }` – public, not stored, no port probe, 10/hour/IP |
| GET | `/scans?websiteId` | history |
| GET | `/scans/:id` | single scan |
| GET | `/scans/latest/:websiteId` | latest scan |
| GET | `/scans/metrics` | dashboard metrics |

## Alerts

| Method | Path | Description |
| --- | --- | --- |
| GET | `/alerts?severity&status&websiteId` | list + `summary` counts |
| PATCH | `/alerts/:id` | `{ status: active \| resolved \| dismissed }` |
| PATCH | `/alerts/bulk` | `{ status, ids? }` – all active when `ids` omitted |
| DELETE | `/alerts/:id` | delete |

## Reports

| Method | Path | Description |
| --- | --- | --- |
| GET | `/reports/:websiteId/pdf` | PDF of latest scan |
| GET | `/reports/:websiteId/csv` | CSV of last 50 scans + latest findings |

## Knowledge (public)

`GET /knowledge?category&search`, `GET /knowledge/:topicId`

## Admin (role `admin`)

`GET /admin/analytics`, `GET /admin/users`, `PATCH /admin/users/:id/role`, `DELETE /admin/users/:id`, `GET /admin/websites`

## Health

`GET /health` → 200 when the database is connected, 503 otherwise.
