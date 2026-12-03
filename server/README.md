# FocusGuard backend

The backend is an Express API backed by MongoDB/Mongoose. The project did not include PS14 model rules or populated API documentation when this backend was added; the field and metric conventions below are explicit implementation defaults and should be reconciled with the team's final PS14 contract.

## Setup

1. Use Node.js 20.19 or newer.
2. From this directory, install the locked dependencies with `npm ci`.
3. Copy `.env.example` to `.env` and set `MONGODB_URI` to the MongoDB Atlas connection string. In PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

4. In Atlas, create a database user, add the development machine's IP to Network Access, and replace the URI placeholders. Set a unique random `JWT_SECRET` of at least 32 characters. Keep `.env` private; it is not tracked.
5. Start the server with `npm run dev` (watch mode) or `npm start`. The default URL is `http://localhost:5000`; `GET /health` reports API/database readiness.
6. To seed an administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then run `npm run seed:admin`. The script is idempotent and does not reset an existing account's password.

`CLIENT_ORIGIN` is a comma-separated origin allowlist (default `http://localhost:5173`). JWT access tokens are signed using HS256 and expire after `JWT_EXPIRES_IN` (default `1h`). Send them as `Authorization: Bearer <accessToken>`.

## API conventions

Success response:

```json
{ "success": true, "data": {}, "message": "Success" }
```

Error response:

```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "Error message" } }
```

Private endpoints require a bearer token. Device pairing is the exception: the high-entropy, ten-minute, single-use code itself authorizes the agent's pair request, so the agent does not need the user's JWT. Responses never include password hashes or pairing-code hashes. User-supplied role values are rejected; new registrations always receive `USER`. Logout increments a per-user token version, invalidating that user's existing access tokens.

| Method and path | Authentication | Request / result |
|---|---|---|
| `POST /api/v1/auth/register` | Public | `{ "name", "email", "password" }`; returns user and access token |
| `POST /api/v1/auth/login` | Public | `{ "email", "password" }`; returns user and access token |
| `POST /api/v1/auth/logout` | Required | Invalidates all current access tokens for the user |
| `GET /api/v1/auth/me` | Required | Returns the current user |
| `POST /api/v1/devices/pairing-codes` | Required | `{ "name", "platform"? }`; returns a one-time code (10-minute expiry) |
| `POST /api/v1/devices/pair` | Pairing code | `{ "pairingCode" }`; atomically consumes the short-lived code and pairs its device |
| `GET /api/v1/devices` | Required | Optional `status`, `limit` (default 20, max 100), `skip` |
| `DELETE /api/v1/devices/:id` | Required | Deletes an owned device |
| `POST /api/v1/sessions` | Required | `{ "deviceId", "plannedDurationMinutes" }`; starts a session |
| `PATCH /api/v1/sessions/:id` | Required | `{ "status": "completed" \| "cancelled" }` and/or `{ "plannedDurationMinutes" }` |
| `GET /api/v1/sessions` | Required | Optional `status`, ISO `from`/`to`, `limit`, `skip` |
| `GET /api/v1/allowlist` | Required | Returns `{ "domains": [] }` when none exists |
| `PUT /api/v1/allowlist` | Required | `{ "domains": ["example.com", "*.example.org"] }` replaces the list |
| `GET /api/v1/schedules` | Required | Returns the user's schedules |
| `POST /api/v1/schedules` | Required | `{ "name", "startTime", "endTime", "weekdays", "timezone"?, "enabled"? }` |
| `PATCH /api/v1/schedules/:id` | Required | Updates supplied schedule fields |
| `DELETE /api/v1/schedules/:id` | Required | Deletes an owned schedule |
| `GET /api/v1/insights` | Required | Returns focus metrics described below |
| `GET /api/v1/admin/users` | `ADMIN` role | Optional `limit` (default 20, max 100), `skip`; returns safe user fields |

Schedule times use 24-hour `HH:mm`. Weekdays are integers `0` (Sunday) through `6` (Saturday). Allowlist entries are domain names, may start with `*.`, and are normalized to lowercase.

### Analytics definitions

- `totalFocusMinutes`: elapsed time across all of the user's sessions; an active session accrues until request time.
- `dailyFocus`: seven UTC calendar days (today and the preceding six), with session time grouped by its start date.
- `weeklyFocusMinutes`: sum of those seven daily buckets.
- `currentStreakDays`: consecutive UTC dates with at least one completed session, counting back from today or yesterday.
- `completionRate`: completed sessions divided by completed plus cancelled sessions, as a percentage; active sessions are excluded.

Durations are elapsed wall-clock time, rounded to two decimal minutes. Session start/end timestamps are assigned by the server, not accepted from clients. A MongoDB unique partial index enforces at most one active session per device even when requests race.

## API smoke testing

Start the backend after configuring Atlas, then use PowerShell in a second terminal:

```powershell
$base = "http://localhost:5000/api/v1"
$account = Invoke-RestMethod -Method Post -Uri "$base/auth/register" `
  -ContentType "application/json" `
  -Body (@{ name = "Test User"; email = "test@example.com"; password = "a-strong-password-123" } | ConvertTo-Json)
$token = $account.data.accessToken
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Method Get -Uri "$base/auth/me" -Headers $headers
$pairing = Invoke-RestMethod -Method Post -Uri "$base/devices/pairing-codes" `
  -Headers $headers -ContentType "application/json" `
  -Body (@{ name = "Test Desktop"; platform = "Windows" } | ConvertTo-Json)
$device = Invoke-RestMethod -Method Post -Uri "$base/devices/pair" `
  -ContentType "application/json" `
  -Body (@{ pairingCode = $pairing.data.pairingCode } | ConvertTo-Json)
Invoke-RestMethod -Method Post -Uri "$base/sessions" `
  -Headers $headers -ContentType "application/json" `
  -Body (@{ deviceId = $device.data.device.id; plannedDurationMinutes = 25 } | ConvertTo-Json)
Invoke-RestMethod -Method Get -Uri "$base/insights" -Headers $headers
```

Other routes can be exercised with the request shapes in the table. `npm test` runs unit and HTTP-boundary tests; database-backed CRUD and end-to-end behavior must be tested against a reachable MongoDB instance.

## Viva notes

- Express routers separate authentication, devices, sessions, allowlists, schedules, and insights.
- Zod middleware validates and normalizes request bodies, query values, and path IDs before handlers execute.
- Mongoose schemas enforce persistence constraints and indexes; ownership is included in resource lookups to prevent cross-user access.
- Passwords are bcrypt-hashed; random pairing codes are stored as indexed SHA-256 digests. JWT claims include a token version, enabling logout revocation without storing bearer tokens.
- Central error middleware gives clients a consistent error contract while avoiding internal exception details in 5xx responses.
- The admin seed reads its credentials from environment variables; it never embeds credentials in source code.
