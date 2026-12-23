# ResolveDesk — System Architecture

## 1. Technology stack

- Frontend: React.js, Vite, Tailwind CSS, React Router, Axios, Lucide React, Recharts.
- Backend: Node.js, Express.js.
- Database: MongoDB Atlas + Mongoose.
- Auth: JWT + bcrypt.
- Validation: Express Validator.
- Testing: Node.js `node:test`, Supertest, Postman.

## 2. System architecture

React SPA (Axios) ↔ Express REST API (`/api`) ↔ MongoDB Atlas (Mongoose). Stateless JWT in `Authorization: Bearer <token>`. Security middleware: Helmet, CORS restricted to frontend origin, rate limiting on auth routes.

## 3. Frontend folder structure

- `src/api/` — axiosInstance, authApi, ticketApi, userApi, dashboardApi
- `src/components/common` — reusable UI (buttons, inputs, cards, protected route)
- `src/components/layout` — navbar, sidebar, footer
- `src/components/tickets` — ticket card, form, list, detail, comment form
- `src/context/AuthContext` — auth state
- `src/hooks` — custom hooks
- `src/pages` — Login, Register, Dashboard, MyTickets, AllTickets, TicketDetail, UserManagement, NotFound
- `src/routes` — React Router config
- `src/utils` — helpers

## 4. Backend folder structure

```
backend/
├── server.js          # starts the server (imports app.js, listens on PORT)
├── app.js            # builds the Express app (middleware: helmet, cors, rate limit, JSON parsing, error handler; mounts route modules) for Supertest
├── .env.example
├── package.json
├── config/           # db.js, jwt.js, env config (CORS origin, JWT secret, Mongo URI, rate limit)
├── controllers/      # auth, ticket, comment, user, dashboard controllers
├── models/           # User, Ticket, Comment, Activity
├── routes/           # auth, ticket, comment, user, dashboard routes
├── middleware/       # auth (JWT verify + DB user reload + inactive rejection), role (requireRole), validate (Express Validator handler), errorHandler, ObjectId param validation
├── validators/       # auth, ticket, comment, user validators
├── services/         # ticketService (transition rules, assignment, comments, activity recording), userService, dashboardService; ticket changes + activity in one MongoDB transaction
├── utils/            # asyncHandler, ObjectId helpers
├── constants/        # roles, ticket statuses, priorities
├── seeds/            # seedAdmin.js (creates initial admin from env vars; refuses if an admin exists)
└── tests/            # Node test runner + Supertest tests (isolated DB)
```

`app.js` and `server.js` are separated so Supertest can import the Express app without starting a listener.

## 5. MongoDB schemas and relationships

- User: `_id, name, email (unique), password (hashed), role (employee|support_engineer|administrator, default employee), isActive, createdAt, updatedAt`.
- Ticket: `_id, title, description, type (it_support|cloud_incident), priority, severity, status (open|assigned|in_progress|resolved|closed), createdBy (ref User), assignedTo (ref User), affectedService, ticketNumber (unique, e.g. TKT-000001), resolvedAt, closedAt, resolutionNotes (required when resolving), createdAt, updatedAt`.
- Comment: `_id, ticket (ref), author (ref User), body, createdAt`.
- Activity: `_id, ticket (ref), actor (ref User), action, before, after, createdAt`.

Relationships: User 1:N Ticket (createdBy), User 1:N Ticket (assignedTo), Ticket 1:N Comment, Ticket 1:N Activity.

Indexes: User.email (unique), Ticket.createdBy, Ticket.assignedTo, Ticket.status, Ticket.type, Ticket.ticketNumber (unique), Comment.ticket, Activity.ticket.

Ticket number generation: atomic counter (findOneAndUpdate on a counter document/collection) + unique index backstop.

Activity consistency: ticket mutation and activity insert in the same MongoDB transaction (Mongoose session); no permanent ticket deletion.

## 6. REST API endpoints

Auth:
- `POST /api/auth/register` (public, employee only)
- `POST /api/auth/login` (public)
- `GET /api/auth/me` (auth)

Users (admin):
- `GET /api/users`
- `POST /api/users`
- `PATCH /api/users/:id`
- `GET /api/users/:id`

Tickets:
- `GET /api/tickets` (role-scoped list)
- `POST /api/tickets`
- `GET /api/tickets/:id`
- `PATCH /api/tickets/:id` (allowlisted fields)
- `POST /api/tickets/:id/assign` (admin only)
- `PATCH /api/tickets/:id/status` (status updates: in_progress, resolved with resolutionNotes)
- `POST /api/tickets/:id/reopen` (ticket owner or admin)
- `GET /api/tickets/:id/activity`

Comments:
- `POST /api/tickets/:id/comments`
- `GET /api/tickets/:id/comments`

Dashboard:
- `GET /api/dashboard/stats` (role-scoped data)

All protected endpoints verify JWT, re-fetch user from DB, reject inactive accounts, use DB role, validate ObjectIds, enforce ownership rules.

## 7. Ticket status transition rules

```
open ──(admin assign)──▶ assigned ──(engineer start work / admin)──▶ in_progress ──(resolve, resolutionNotes required)──▶ resolved ──(owner/admin close)──▶ closed
                                                      ▲  (reopen: owner/admin)───────────────────────────────────┘
                                                      └────(reopen → open; clears assignment and resolution fields)
```

Rules:
1. open → assigned: admin only; sets assignedTo.
2. assigned → in_progress: assigned engineer (of that ticket) or admin.
3. in_progress → resolved: assigned engineer or admin; resolutionNotes required.
4. resolved → closed: ticket owner (Employee) or admin.
5. resolved|closed → open (reopen): ticket owner or admin; clears assignedTo, resolutionNotes, resolvedAt, closedAt; history preserved.
6. Any other transition → 409.
7. Every transition creates an activity record.

## 8. Testing strategy summary

Node.js `node:test` + Supertest, isolated `MongoMemoryReplSet` test database. Configure its installed MongoDB executable with `MONGOMS_SYSTEM_BINARY` and disable runtime downloads; tests never use the application/production database URI. Tests cover authentication, authorization, ownership, inactive accounts, duplicate registration, role escalation, assignment, lifecycle, comments, activity history, invalid inputs, and dashboard isolation.
