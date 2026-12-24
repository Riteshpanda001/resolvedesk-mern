# ResolveDesk — System Architecture

## 1. Technology stack

- Frontend: React.js, Vite, Tailwind CSS, React Router, Axios, Lucide React, Recharts.
- Backend: Node.js, Express.js.
- Database: MongoDB Atlas + Mongoose.
- Auth: JWT + bcrypt.
- Validation: Express Validator.
- Testing: Node.js `node:test`, Supertest, Postman.

## 2. System architecture

React SPA (Axios) ↔ Express REST API (`/api`) ↔ MongoDB Atlas (Mongoose). Bearer JWT in `Authorization: Bearer <token>`. Security middleware: Helmet, CORS restricted to configured frontend origin (allows `If-Match`, exposes `ETag`), and rate limiting on auth routes.

## 3. Frontend structure and behavior

The implementation under `frontend/src/` separates:

- `components/` — shared UI, dashboard charts, ticket filters/forms/tables, status and priority badges.
- `layouts/` — responsive application shell, sidebar, breadcrumbs, and profile/logout controls.
- `pages/` — login, employee registration, role-scoped dashboard, ticket list/create/details, user management, and static/unauthorized/not-found pages.
- `routes/` — authentication and role guards.
- `services/` — centralized Axios client plus auth, ticket, dashboard, and user API services.
- `context/` and `hooks/` — session/authentication state and `useAuth`.
- `constants/` and `utils/` — API enum values, permissions, labels, and formatting helpers.
- `tests/` — Vitest and React Testing Library tests (API mocks are limited to tests).
- `public/` — static favicon. The frontend currently has no `src/assets/` directory.

`VITE_API_BASE_URL` selects the API root and defaults to `http://localhost:5000/api`. The client unwraps the backend `{ success, data, error?, message? }` envelope and centralizes handling for authentication failures, validation errors, conflicts, rate limiting, server failures, and network errors. It stores a bearer token only in tab-scoped `sessionStorage` and restores the profile through `GET /api/auth/me`. This limits persistence compared with `localStorage` but remains exposed to JavaScript executing in the origin; passwords are not stored.

The route set is `/login`, `/register`, `/`, `/tickets`, `/tickets/new`, `/tickets/:ticketId`, and administrator-only `/users`. Role-aware controls are a usability measure only: API-side database ownership, role, active-user and status checks remain authoritative. Ticket detail responses preserve their exact `ETag`, and all versioned mutations send that exact value as `If-Match`. A stale-version 409 prompts the user to reload the current ticket. Category and type are creation-only in the UI, matching the backend allowlist.

## 4. Backend and frontend file inventory

```
backend/
├── server.js          # starts the server (imports app.js, listens on PORT)
├── app.js             # Express middleware and route wiring; proxy trust is set before rate limiting
├── .env.example
├── package.json
├── config/            # db.js and env.js (database, auth, CORS, rate limits, trust proxy)
├── controllers/       # auth, dashboard, health, ticket (including comments/activity), and user controllers
├── models/            # User, Ticket, Comment, Activity, Counter
├── routes/            # auth, dashboard, health, ticket, and user routes
├── middleware/        # authentication, role enforcement, validation, and centralized errors
├── validators/        # auth and ticket request validators
├── services/          # ticket, user, and dashboard business logic
├── utils/             # API responses, errors, counters, password validation
├── constants/         # roles and ticket values
├── seeds/             # idempotent initial administrator seed
└── tests/             # Node test runner + Supertest tests (isolated replica-set database)
```

`app.js` and `server.js` are separated so Supertest can import the Express app without starting a listener.

The frontend root also contains `index.html`, `vite.config.js`, `vercel.json`, and its package manifest. React code is under `frontend/src/` with `App.jsx`, `main.jsx`, `index.css`, and the directories listed above. Vercel rewrites SPA routes to `index.html`; the deployed build must continue to serve static files.

`TRUST_PROXY_HOPS` defaults to `0` (disabled). Set a hop count from `1` to `5` only after verifying the complete production proxy chain; the Render ingress hop count has not been independently confirmed.

## 5. MongoDB schemas and relationships

- User: `_id, name, email (trimmed, lowercase, unique), password (bcrypt cost 12; excluded from queries and JSON), department, role (employee|support_engineer|administrator, default employee), isActive, createdAt, updatedAt`.
- Ticket: `_id, ticketNumber (unique, e.g. RD-000001), title, description, type (it_support|cloud_incident), category (hardware|software|network|account_access|cloud_infrastructure|other), priority/severity (low|medium|high|critical), status (open|assigned|in_progress|resolved|closed), createdBy (ref User), assignedTo (ref User), affectedService, resolutionNotes (required when resolving), resolvedAt, closedAt, createdAt, updatedAt, __v (optimistic mutation version)`.
- Comment: `_id, ticket (ref), author (ref User), body, createdAt`.
- Activity: `_id, ticket (ref), actor (ref User), action, before, after, createdAt`.
- Counter: `_id, sequence`; transactional counter for ticket numbering plus a singleton guard sequence that serializes administrator demotion/deactivation and assignment to active engineers.

Relationships: User 1:N Ticket (createdBy), User 1:N Ticket (assignedTo), Ticket 1:N Comment, Ticket 1:N Activity. Authorized ticket responses preserve the existing `createdBy` and `assignedTo` IDs and add `createdByUser` / `assignedToUser` summaries containing only `id`, `name`, and `role`.

Indexes: User.email (unique), Ticket.ticketNumber (unique), Ticket.createdBy+createdAt, Ticket.assignedTo+createdAt, Ticket.status+priority, Ticket.type+category, Comment.ticket+createdAt, Activity.ticket+createdAt and Activity.actor+createdAt.

Ticket number generation: a transactional atomic `findOneAndUpdate` counter increment plus the unique ticket-number index backstop. Ticket mutations require `If-Match: "<version>"`; updates compare-and-increment `__v` in a transaction and return 409 on a stale version. Responses include the new version as an `ETag`.

Activity consistency: ticket mutation and activity insert, or comment insert and its activity, use the same MongoDB transaction (Mongoose session). No permanent ticket or user deletion endpoint exists. A shared transactional guard serializes account role/active-status changes with last-active-administrator checks and assignment to active engineers.

MongoDB transactions require a replica set. Use MongoDB Atlas or a separately configured local one-member replica set; the application does not configure or modify local MongoDB services.

## 6. REST API endpoints

Auth:
- `POST /api/auth/register` (public, employee only)
- `POST /api/auth/login` (public)
- `GET /api/auth/me` (auth; returns the current database user)

Registration persists only `name`, normalized `email`, validated `password`, and `department`; the server always sets the employee role and active status. Passwords require 12+ characters, lower/uppercase, a digit and a special character, and no more than 72 UTF-8 bytes. Duplicate emails return 409. Login returns a signed HS256 JWT with an expiration and a password-free profile. Authentication verifies HS256 signature and expiration, requires a valid subject and expiration claim, reloads the user from MongoDB, and rejects deleted or inactive accounts. `requireRole` checks the reloaded database role, not a client-supplied or token role.

`npm run seed:admin` requires `MONGO_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_DEPARTMENT`. The seed creates one active administrator. Rerunning with the same administrator is a no-op; a matching non-admin or a different existing administrator causes a clear failure instead of promotion or replacement.

| Method | Endpoint | Access / behavior |
|---|---|---|
| `GET` | `/api/tickets?page=1&limit=20&q=...&status=...&type=...&priority=...&severity=...&category=...&sortBy=createdAt&sortOrder=desc` | Authenticated, role-scoped list; page size ≤100 |
| `POST` | `/api/tickets` | Employee or admin; creates open ticket |
| `GET` | `/api/tickets/:id` | Role-scoped detail; inaccessible tickets return 404 |
| `PATCH` | `/api/tickets/:id` | Owner/assigned engineer/admin; title, description, priority, severity, affectedService and `If-Match`; category is creation-only |
| `POST` | `/api/tickets/:id/assign` | Admin; `{ "engineerId": "<id>" }`; active engineers only; `If-Match` |
| `PATCH` | `/api/tickets/:id/status` | Assigned engineer/admin; starts work or resolves with `resolutionNotes`; `If-Match` |
| `POST` | `/api/tickets/:id/close` | Ticket owner/admin; resolved tickets only; `If-Match` |
| `POST` | `/api/tickets/:id/reopen` | Ticket owner/admin; resolved/closed tickets; clears current assignment/resolution fields; `If-Match` |
| `POST` | `/api/tickets/:id/comments` | Owner/assigned engineer/admin; `{ "body": "..." }` |
| `GET` | `/api/tickets/:id/comments?page=1&limit=20` | Ticket-visible users; paginated |
| `GET` | `/api/tickets/:id/activity?page=1&limit=20` | Ticket-visible users; paginated audit history |
| `GET` | `/api/users?page=1&limit=20&role=...&isActive=true&q=...&sortBy=createdAt&sortOrder=desc` | Admin; paginated/searchable/filterable/sortable |
| `GET` | `/api/users/:id` | Admin |
| `POST` | `/api/users` | Admin; creates support engineer or administrator |
| `PATCH` | `/api/users/:id` | Admin; changes role and/or active status; last active admin protected |
| `GET` | `/api/dashboard/stats` | Authenticated; aggregated statistics and recent activity scoped by role |

Pagination parameters are validated, with a maximum page size of 100. Search strings are escaped as literal text, query filters and sort keys are allowlisted, and mutation fields are explicitly allowlisted. Ticket categories are `hardware`, `software`, `network`, `account_access`, `cloud_infrastructure`, and `other`; priorities/severities are `low`, `medium`, `high`, and `critical`.

Sorting by priority uses urgency rank `critical > high > medium > low`, then `_id` as a deterministic tie-breaker, before pagination. Other sort fields retain their existing database sort behavior. The additional user summaries do not change role-scoped ticket lookup, required mutation inputs, status codes, or ETag/If-Match behavior.

All protected endpoints verify JWT, re-fetch user from DB, reject inactive accounts, use DB role, validate ObjectIds, enforce ownership rules.

## 7. Ticket status transition rules

```
open ──(admin assign)──▶ assigned ──(engineer start work / admin)──▶ in_progress ──(resolve, resolutionNotes required)──▶ resolved ──(owner/admin close)──▶ closed
                                                      ▲  (reopen: owner/admin)───────────────────────────────────┘
                                                      └────(reopen → open; clears assignment and resolution fields)
```

Rules:
1. open → assigned: admin only; sets assignedTo. Admin may reassign while the ticket remains assigned.
2. assigned → in_progress: assigned engineer (of that ticket) or admin.
3. in_progress → resolved: assigned engineer or admin; resolutionNotes required.
4. resolved → closed: ticket owner (Employee) or admin.
5. resolved|closed → open (reopen): ticket owner or admin; clears assignedTo, resolutionNotes, resolvedAt, closedAt; history preserved.
6. Any other transition → 409.
7. Every transition creates an activity record.

## 8. Testing strategy summary

Node.js `node:test` + Supertest, isolated `MongoMemoryReplSet` test database. Configure its installed MongoDB executable with `MONGOMS_SYSTEM_BINARY` and disable runtime downloads; tests never use the application/production database URI. Tests cover authentication, authorization, ownership, inactive accounts, duplicate registration, role escalation, assignment, lifecycle, comments, activity history, invalid inputs, and dashboard isolation.
