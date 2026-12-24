# ResolveDesk — Requirements Specification

## 1. Problem statement

ResolveDesk is a centralized IT Helpdesk & Cloud Incident Management System for Frigga Cloud — employees report IT support tickets and cloud incidents, support engineers work them through the lifecycle, administrators oversee users, tickets and dashboards.

## 2. Proposed solution

A MERN stack (React + Vite + Tailwind CSS + React Router + Axios + Lucide React + Recharts frontend; Node + Express + Mongoose + JWT + bcrypt + Express Validator backend; MongoDB Atlas). One unified Ticket model for IT support and cloud incidents. Public registration creates employee accounts only. JWT auth: verify token, re-fetch user from MongoDB, reject inactive/deleted accounts, authorize by the current database role. Security middleware: Helmet, CORS restricted to the frontend origin, rate limiting on auth routes. Input validation (Express Validator) plus ObjectId validation; updates use explicit field allowlists. Passwords hashed with bcrypt (salt ≥ 10) and never exposed. Ticket changes and activity records written atomically (MongoDB transactions on Atlas). Ticket references (ticketNumber) generated safely under concurrency via an atomic counter; unique index as backstop.

## 3. Functional requirements

- FR-01 Public registration creates employee accounts only.
- FR-02 Login returns JWT.
- FR-03 Protected routes require a valid, unexpired JWT with a verified signature; 401 otherwise.
- FR-04 After JWT verification, user is re-fetched from MongoDB; inactive/deleted accounts rejected (401).
- FR-05 Authorization uses the current database role.
- FR-06 Duplicate email registration → 409.
- FR-07 Input validation (Express Validator) and ObjectId param validation; invalid → 400.
- FR-08 Create ticket (title, description, type `it_support|cloud_incident`, category, priority, severity, optional affectedService); status defaults to `open`; allowed for Employee and Administrator.
- FR-09 List tickets with keyword search, filters, sorting and pagination; role-scoped (employee: own; engineer: assigned; admin: all).
- FR-10 View ticket detail (ownership rules).
- FR-11 Update permitted fields via allowlist (title, description, priority, severity, affectedService) on own open/assigned tickets (employee), assigned tickets (engineer), all tickets (admin).
- FR-12 Assign/reassign: admin only; open → assigned.
- FR-13 Start work: assigned → in_progress (assigned engineer or admin).
- FR-14 Resolve: in_progress → resolved (assigned engineer or admin); resolutionNotes mandatory.
- FR-15 Close: resolved → closed (ticket owner or admin).
- FR-16 Reopen: resolved/closed → open (ticket owner or admin); clears assignment and resolution fields; history preserved.
- FR-17 Invalid status transitions → 409.
- FR-18 Employee adds comments to own tickets.
- FR-19 Engineer adds comments to assigned tickets.
- FR-20 Admin adds comments to any ticket.
- FR-21 Each comment creates an activity entry.
- FR-22 Every ticket change (create, assign, status transition, comment) creates an activity record (actor, action, before/after, timestamp).
- FR-23 Employee dashboard: total personal tickets, open, in-progress, resolved, closed.
- FR-24 Engineer dashboard: assigned tickets, pending tickets (assigned, not yet in progress), resolved tickets, critical incidents (critical priority among assigned tickets).
- FR-25 Admin dashboard: total users and tickets, status distribution, priority distribution, severity distribution, cloud incident statistics, engineer workload, average resolution time, recent activity.
- FR-26 All dashboard queries respect role-based data access.
- FR-27 Admin: list users, create support engineer/administrator accounts, activate/deactivate accounts, change roles.
- FR-28 Last active administrator cannot be deactivated or demoted.
- FR-29 User accounts store a normalized, unique email, name, department, bcrypt password hash, role, active status, and timestamps.
- FR-30 Public registration accepts only employee-profile fields; role and active status are assigned by the server.
- FR-31 Registration and administrator seeding require passwords of at least 12 characters with lowercase, uppercase, numeric, and special characters; bcrypt input is limited to 72 UTF-8 bytes.
- FR-32 The administrator seed uses environment-provided values, can be safely rerun for the same administrator, and never promotes an existing non-administrator.
- FR-33 Ticket numbers use the unique `RD-000001` format, generated through a transactional atomic counter.
- FR-34 Ticket categories are `hardware|software|network|account_access|cloud_infrastructure|other`; priorities and severities are `low|medium|high|critical`.
- FR-35 Ticket updates, assignment, status changes, close and reopen require the latest `If-Match` version; stale concurrent updates return 409.
- FR-36 Ticket mutations and their activity records are committed atomically; comments and their activity records are committed atomically.
- FR-37 Ticket list and administrator user list support validated pagination, filtering, search and sorting. Page size is limited to 100.
- FR-38 Dashboard aggregates total/status/priority/category counts and recent activity within the caller's accessible ticket scope.
- FR-39 Administrator user management supports listing, retrieval, engineer/administrator creation, role changes and activation changes; no permanent user or ticket deletion is exposed.
- FR-40 Ticket category is selected at creation and is not editable after creation; ticket updates are restricted to the FR-11 allowlist.
- FR-41 The React frontend provides login, employee-only registration, secure-session restoration through `GET /api/auth/me`, logout, and protected/role-scoped routes.
- FR-42 Employee, support engineer, and administrator dashboards and navigation expose only the backend-supported, role-appropriate views and actions.
- FR-43 Ticket pages provide validated creation, list filters/search/sorting/pagination, details, permitted updates, comments, activity history, assignment, and lifecycle actions using the existing API contracts.
- FR-44 The frontend preserves the exact ticket-detail `ETag` and sends it as `If-Match` on every versioned ticket mutation; stale-version conflicts prompt reload without silent overwrite.
- FR-45 The frontend provides administrator-only user listing, support-account creation, role changes, and activation changes, and displays API errors such as last-active-administrator conflicts.
- FR-46 Frontend API integration uses `VITE_API_BASE_URL`, handles loading/empty/error states, stores no passwords, and uses tab-scoped token storage with its JavaScript-accessible XSS risk documented.
- FR-47 Authorized ticket responses retain the creator/assignee IDs and provide summaries containing only user ID, name, and role; inaccessible tickets remain unavailable.
- FR-48 Priority sorting uses urgency order (critical, high, medium, low), a deterministic tie-breaker, and applies filters and role scope before pagination.
- FR-49 Clearing ticket filters resets all filter values and pagination, clears stale errors, and reloads the first page with a visible loading state.
- FR-50 The Vercel deployment supports React Router direct-route refresh while continuing to serve built static assets.

## 4. Non-functional requirements

- NFR-01 All API responses use a consistent JSON envelope: `{ success, data, error?, message? }`.
- NFR-02 Centralized error middleware with proper status codes (400, 401, 403, 404, 409, 500).
- NFR-03 Input validation and ObjectId validation.
- NFR-04 Security middleware: Helmet, CORS restricted to the frontend origin, rate limiting on auth routes.
- NFR-05 bcrypt password hashing (salt ≥ 10); passwords never exposed in API responses.
- NFR-06 RESTful API with standard HTTP methods and status codes.
- NFR-07 Responsive mobile-first frontend; works on desktop and mobile viewports.
- NFR-08 Code is JavaScript only, in a clean modular structure.
- NFR-09 No hardcoded credentials; `.env` never committed; `.env.example` template.
- NFR-10 Secure seed script for initial admin.

## 5. User roles and permissions

| Capability | Employee | IT Support Engineer | Administrator |
| Register (public) | Yes | No | No |
| Login | Yes | Yes (admin-created account) | Yes |
| Create ticket | Yes | No | Yes |
| View own tickets | Own only | Assigned only | All |
| View assigned tickets | No | Assigned only | All |
| Edit permitted fields | Own open/assigned tickets | Assigned tickets | All tickets |
| Assign/reassign | No | No | Yes |
| Start work (assigned→in_progress) | No | Assigned tickets | All tickets |
| Resolve (in_progress→resolved) | No | Assigned tickets | All tickets |
| Close resolved ticket | Own resolved tickets | No | All tickets |
| Reopen resolved/closed ticket | Own resolved/closed tickets | No | All tickets |
| Add comments | Own tickets | Assigned tickets | All tickets |
| Manage users and roles | No | No | Yes |
| View dashboards | Personal stats | Assigned stats | Complete analytics |

## 6. User workflows

- W1 Employee creates ticket (open).
- W2 Admin assigns (open→assigned).
- W3 Assigned engineer starts work (assigned→in_progress).
- W4 Assigned engineer resolves (in_progress→resolved, resolutionNotes required).
- W5 Ticket owner or admin closes resolved ticket (→closed).
- W6 Ticket owner or admin reopens resolved/closed (→open, assignment and resolution fields cleared, history preserved).
- W7 Add comments (role-scoped).
- W8 View role-scoped dashboard.

## 7. Ticket status transition rules

Summary: Open → Assigned (admin) → In Progress (assigned engineer/admin) → Resolved (assigned engineer/admin, resolutionNotes required) → Closed (ticket owner/admin). Reopen: resolved/closed → Open (ticket owner/admin). Invalid transitions → 409. (Full rules in architecture.md.)

## 8. Security and validation requirements

- SEC-01 Env-only secrets (JWT_SECRET, MONGO_URI).
- SEC-02 bcrypt password hashing (cost 12; salt ≥ 10); reject passwords longer than bcrypt's 72-byte input limit.
- SEC-02a Registration passwords require at least 12 characters, including lowercase, uppercase, numeric, and special characters.
- SEC-03 JWT expiry (e.g., 7 days); expired tokens rejected with 401.
- SEC-04 User re-fetched from DB after JWT verification; inactive/deleted rejected.
- SEC-05 Authorization uses the current database role.
- SEC-06 Field allowlists on updates.
- SEC-07 Helmet, CORS restricted, rate limit on auth.
- SEC-08 Input + ObjectId validation.
- SEC-09 Never expose password hashes or sensitive data in responses.
- SEC-10 Last active administrator cannot be deactivated or demoted.
- SEC-11 Secure seed script for initial admin (env vars).
- SEC-12 `.env` never committed; `.env.example` template.
- SEC-13 JWTs use HS256 only, require a signature and expiration, and are verified against the configured secret.
- SEC-14 Public registration assigns `employee` and active status server-side; request-supplied role/status/password-hash properties are never persisted.
- SEC-15 Ticket query filters and sort fields use allowlists; search text is treated as escaped literal text, never as a MongoDB query expression.
- SEC-16 Ticket mutation uses an ETag/`If-Match` version compare-and-set; stale writes fail with 409 instead of silently overwriting newer data.
- SEC-17 The active-administrator guard serializes administrator role/status changes and ticket assignments that depend on active engineer status.
- SEC-18 Ticket detail user summaries include only ID, name, and role; password hashes, credentials, email, and department are not added.
- SEC-19 Express proxy trust is disabled by default and may be enabled only with a validated hop count confirmed for the production proxy chain.

## 8a. Deployment constraints

Ticket numbering and ticket/activity atomicity depend on MongoDB transactions. Use Atlas or a local one-member replica set; a standalone MongoDB deployment is not sufficient. Configure Vercel with `frontend` as the root, `npm run build`, output directory `dist`, and public `VITE_API_BASE_URL`. Configure backend CORS to the exact frontend origin. Verify the Render proxy chain before choosing `TRUST_PROXY_HOPS`; production deployment and direct-route refresh require acceptance testing.

## 9. Testing strategy

Node.js `node:test` + Supertest with an isolated MongoMemoryReplSet test database; tests for authentication, authorization, ownership, inactive accounts, duplicate registration, role escalation, ticket assignment, ticket lifecycle, comments, activity history, invalid inputs and dashboard data isolation; never run destructive tests against the production database.

## 10. Project limitations

- No real AWS/Azure monitoring (cloud incidents manual).
- No password reset.
- No file attachments.
- No real-time notifications.
- Initial admin via seed script.
- Advanced features deferred.

## 11. 72-hour roadmap

Hours 0–4: Requirements and architecture.
Hours 4–12: Backend setup, database and authentication.
Hours 12–24: Ticket management, comments, activity history and user management.
Hours 24–32: Frontend setup, authentication pages and application layout.
Hours 32–48: Role-specific dashboards, ticket pages and API integration.
Hours 48–60: Automated testing, integration testing and bug fixing.
Hours 60–68: Documentation, screenshots and security review.
Hours 68–72: Final verification and submission preparation.

## 12. Manual verification steps

V-1 register creates an employee account only
V-2 duplicate registration → 409
V-3 protected route without token → 401
V-4 employee list shows only own tickets
V-5 engineer list shows only assigned tickets
V-6 admin list shows all tickets
V-7 non-admin assignment attempt → 403
V-8 invalid status transition → 409
V-9 resolve without resolutionNotes → rejected
V-10 employee can close own resolved ticket and reopen own resolved/closed tickets
V-11 dashboard data is role-scoped
V-12 concurrent ticket updates with one version produce one success and one 409
V-13 concurrent administrator demotion/deactivation leaves at least one active administrator
V-14 failed ticket/activity transaction leaves neither a partial ticket nor consumed ticket number
