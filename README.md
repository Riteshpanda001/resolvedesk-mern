# ResolveDesk - IT Helpdesk & Cloud Incident Management System

ResolveDesk is a MERN application for employee IT support tickets and cloud incidents. The backend provides authentication, role-based ticket management, user administration, and role-scoped dashboard APIs.

## Backend setup

Requirements: Node.js 24 and MongoDB. From `backend/`, copy `.env.example` to `.env` and configure `MONGO_URI`, a random `JWT_SECRET` of at least 32 bytes, and the allowed `CORS_ORIGIN`. Keep `.env` out of version control.

```powershell
cd backend
npm install
npm start
```

### Authentication

- `POST /api/auth/register` accepts `name`, `email`, `password`, and `department`; it always creates an active employee. Client-supplied role/status fields are ignored.
- `POST /api/auth/login` accepts `email` and `password` and returns a JWT and password-free user profile.
- `GET /api/auth/me` requires `Authorization: Bearer <token>` and returns the current database profile.

Passwords require at least 12 characters with lowercase, uppercase, numeric, and special characters, and are limited to 72 UTF-8 bytes for bcrypt. JWTs are signed with HS256, expire according to `JWT_EXPIRES_IN`, and are checked against the current user record on every authenticated request.

### Ticket management

All ticket endpoints require a bearer token. Employees can create tickets and access their own; engineers can access tickets assigned to them; administrators can access all tickets. Ticket categories are `hardware`, `software`, `network`, `account_access`, `cloud_infrastructure`, and `other`. Priorities and severities are `low`, `medium`, `high`, and `critical`. Ticket types are `it_support` and `cloud_incident`.

Create a ticket:

```http
POST /api/tickets
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Cannot access the reporting service",
  "description": "The reporting service returns an error for my account.",
  "type": "it_support",
  "category": "software",
  "priority": "high",
  "severity": "medium",
  "affectedService": "Reporting"
}
```

The response contains a ticket number such as `RD-000001` and an `ETag`, initially `"0"`. Ticket update, assignment, status, close, and reopen requests require that version in `If-Match`; a stale version returns `409`, and a missing version returns `428`.

```http
POST /api/tickets/<ticket-id>/assign
Authorization: Bearer <admin-token>
If-Match: "0"
Content-Type: application/json

{ "engineerId": "<active-engineer-id>" }
```

Advance work with `PATCH /api/tickets/<ticket-id>/status` and `{ "status": "in_progress" }`. Resolve with `{ "status": "resolved", "resolutionNotes": "Service restored and verified." }`; resolution notes are mandatory. Close a resolved ticket with `POST /api/tickets/<ticket-id>/close`; reopen a resolved or closed ticket with `POST /api/tickets/<ticket-id>/reopen`. Reopening clears the current assignment and resolution fields but preserves activity history.

`GET /api/tickets` supports `page`, `limit` (maximum 100), `sortBy`, `sortOrder`, `q`, `status`, `type`, `priority`, `severity`, and `category`. Category is chosen when creating a ticket and is not editable later; updates allow title, description, priority, severity, and affected service. Ticket comments use `/api/tickets/<ticket-id>/comments`; immutable audit history uses `/api/tickets/<ticket-id>/activity`. Ticket mutations and matching activity records are committed in the same MongoDB transaction.

### Administrator and dashboard APIs

- `GET /api/users` and `GET /api/users/<user-id>` list or retrieve users; `POST /api/users` creates an engineer or administrator; `PATCH /api/users/<user-id>` changes a role and/or active status. Administrators only. The last active administrator cannot be demoted or deactivated, including under concurrent requests.
- `GET /api/dashboard/stats` returns status, priority, category, and recent-activity statistics scoped to the caller's tickets (or system-wide for an administrator).

All list endpoints return pagination metadata and validate filter/sort parameters. Request fields are allowlisted; ownership is applied in database queries, not in the client.

### Initial administrator

Set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_DEPARTMENT`, and `MONGO_URI` in the ignored `backend/.env`, then run:

```powershell
npm run seed:admin
```

The seed is safe to rerun for the same administrator. It refuses to promote an existing non-admin account or create a second administrator.

### Automated tests and audits

Tests use Node's built-in test runner, Supertest, and an isolated in-memory replica set. Set the MongoDB binary explicitly to the already-installed executable; the test setup disables runtime downloads:

```powershell
$env:MONGOMS_SYSTEM_BINARY='C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe'
$env:MONGOMS_VERSION='8.3.4'
$env:MONGOMS_RUNTIME_DOWNLOAD='false'
cd backend
npm test
npm audit
npm audit --omit=dev
```

Tests do not connect to the configured application `MONGO_URI`.
