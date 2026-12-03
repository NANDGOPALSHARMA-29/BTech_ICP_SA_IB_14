# Focus Mode Lockdown

Focus Mode is a local-first focus application with a React dashboard, an Express/MongoDB API, and an Electron desktop companion. The desktop agent is responsible for local focus enforcement; the backend stores accounts and focus data and verifies device pairing. The backend does not remotely execute operating-system commands.

## Project structure

```text
.
├── client/   React + Vite dashboard
├── server/   Express REST API + MongoDB models
├── agent/    Electron desktop companion + localhost WebSocket server
└── docs/     API and architecture documentation (in progress)
```

There is no root npm package. Install dependencies and run commands from each project folder.

## Stack

- **Client:** React, Vite, React Router, Axios, Tailwind CSS, Recharts
- **Server:** Node.js, Express, Mongoose, MongoDB, JWT, Zod, bcryptjs
- **Agent:** Electron, Node.js, `ws`
- **Local communication:** WebSocket bound to `127.0.0.1:4545`

## What is implemented

- Account registration, login, logout, and current-user API
- JWT access tokens and bearer-token authentication
- User and admin roles, with an admin seed script
- Device records, pairing-code creation and redemption endpoints, listing, and unpairing
- Focus session start, update/end, and history endpoints
- Allow-list, schedules, insights, and admin user-list endpoints
- Local desktop agent with a tray UI, localhost WebSocket server, focus controls, and recovery handling

The dashboard has UI for additional settings and admin operations. See [Integration status](#integration-status) for known API and agent gaps before relying on those screens.

## Requirements

- Node.js (Node 22 LTS is used for development)
- npm
- MongoDB, either local or hosted
- Windows or macOS for desktop-agent OS integration

## Local setup

### 1. Configure and run the server

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set a working MongoDB URI and a private JWT secret. Generate a secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Required settings:

| Variable | Purpose | Example |
| --- | --- | --- |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/focus_mode_lockdown` |
| `JWT_SECRET` | Signs access tokens; use a random secret of at least 32 characters | generated value |

Other settings are documented in `.env.example`: `PORT` (default `5000`), `JWT_EXPIRES_IN` (default `1h`), `CLIENT_ORIGIN` (default `http://localhost:5173`), and optional admin seed values.

Start the API:

```powershell
npm run dev
```

The API listens on `http://localhost:5000` by default. `GET /health` reports database readiness.

### 2. Run the client

In a second terminal:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL printed in the terminal, usually `http://localhost:5173`. The client API defaults to `http://localhost:5000/api/v1`. To override it, create `client/.env` with:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

### 3. Run the desktop agent

In a third terminal:

```powershell
cd agent
npm install
npm start
```

Set `AGENT_PORT` in the process environment to override the default port (`4545`). The WebSocket server binds to `127.0.0.1`, not a public network interface. The dashboard's local WebSocket integration is still in progress; see the known gaps below.

## Useful commands

Run these commands from the relevant project folder:

| Project | Command | Description |
| --- | --- | --- |
| Client | `npm run lint` | Run ESLint |
| Client | `npm run build` | Build the production dashboard |
| Client | `npm run preview` | Preview the production build |
| Server | `npm test` | Run Node test suite |
| Server | `npm run seed:admin` | Create or promote the configured admin account |
| Agent | `npm test` | Run agent and WebSocket protocol tests |
| Agent | `npm run build:win` | Build Windows installers |
| Agent | `npm run build:mac` | Build a macOS DMG (run on macOS) |

To seed an admin, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` first. The password must be at least 12 characters. `ADMIN_NAME` is optional.

## REST API overview

Base URL: `http://localhost:5000/api/v1`

Most authenticated endpoints require:

```http
Authorization: Bearer <accessToken>
```

API responses use a common envelope with `success`, `data`, and `message` fields. Validation errors and application errors include an error code and message.

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | No | Create account |
| `POST` | `/auth/login` | No | Log in and receive an access token |
| `POST` | `/auth/logout` | Yes | Revoke current tokens |
| `GET` | `/auth/me` | Yes | Get current user |
| `POST` | `/devices/pairing-codes` | Yes | Create a short-lived pairing code |
| `POST` | `/devices/pair` | No | Redeem a pairing code |
| `GET` | `/devices` | Yes | List the current user's devices |
| `DELETE` | `/devices/:id` | Yes | Unpair/remove a device |
| `POST` | `/sessions` | Yes | Start a focus session for a paired device |
| `GET` | `/sessions` | Yes | List session history |
| `PATCH` | `/sessions/:id` | Yes | Update or end an active session |
| `GET` | `/allowlist` | Yes | Read allowed domains |
| `PUT` | `/allowlist` | Yes | Replace allowed domains |
| `GET`, `POST` | `/schedules` | Yes | List or create schedules |
| `PATCH`, `DELETE` | `/schedules/:id` | Yes | Update or remove a schedule |
| `GET` | `/insights` | Yes | Get focus analytics |
| `GET` | `/admin/users` | Admin | List users |

The health endpoint is outside the API prefix: `GET /health`.

## Security and local-control model

- Passwords are stored as bcrypt hashes.
- Access tokens are short-lived JWTs. The client currently stores the token in `localStorage` and sends it as a bearer token; logout increments a token version to revoke existing tokens.
- Pairing codes are single-use and expire after 10 minutes. The backend stores a SHA-256 hash rather than the raw code.
- The agent's WebSocket server listens only on loopback (`127.0.0.1:4545`).
- Focus actions are performed by the locally installed agent. Users can end focus locally through the agent UI or tray menu.
- Browser, agent, and OS-critical processes are protected by the agent allow-list logic.

## Integration status

The client, server, and agent are separate projects with some API and protocol mismatches still being integrated:

1. **Device pairing formats differ.** The server creates a 48-character pairing code through `/devices/pairing-codes`. The agent currently displays its own six-digit local code, and the browser has not yet connected that code flow to the agent's WebSocket `paired` message. Do not treat device pairing as end-to-end until these flows are reconciled.
2. **AgentContext is still a client mock.** The Electron agent has a local WebSocket protocol, but the React context has not yet been replaced with a live WebSocket client.
3. **Focus-session payloads differ.** The server expects `deviceId` and `plannedDurationMinutes`; some dashboard code sends `durationMin`, `allowList`, and `startedAt` instead.
4. **Allow-list formats differ.** The server validates `domains`; the dashboard currently sends `apps`.
5. **Some settings and admin UI endpoints are not implemented on the server.** The server currently provides the admin user list, while the client also requests settings, profile/password updates, admin presets, and admin stats.

Work through these as separate integration features and keep each feature in its own local commit. The dashboard may show preview data when an API is unavailable; that data is not persisted to MongoDB.

## License

No root-level license file is currently present. Check with the project owner before redistributing the application.
