# ResolveDesk Testing and Dependency Security Report

## Phase 3 backend tests

The backend uses Node.js 24's built-in `node:test` runner with Supertest. Its setup starts a one-member `MongoMemoryReplSet` and connects Mongoose only to the generated test URI; tests do not use the application `MONGO_URI`.

`tests/health.test.js` verifies connected HTTP 200 and disconnected HTTP 503. `tests/errorHandling.test.js` verifies unknown-route 404, malformed-JSON 400, standardized client errors, and sanitized internal errors.

### Test execution

Use PowerShell from the repository root. The MongoDB executable is configured via environment variable, and runtime downloads are explicitly disabled:

```powershell
$env:MONGOMS_SYSTEM_BINARY='C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe'
$env:MONGOMS_RUNTIME_DOWNLOAD='false'
$env:MONGOMS_DISABLE_POSTINSTALL='1'
cd backend
npm test
```

The configured executable reports MongoDB `v8.3.4`. mongodb-memory-server emits a warning that its default requested binary is `8.3.16`, then selects the configured system binary. Tests passed with this binary and did not download a MongoDB archive or use/modify the regular local MongoDB service.

Final result: **5 tests passed, 0 failed** across two test files (2 health and 3 error-handling cases).

## Runtime and bcrypt checks

- Node.js: `v24.18.0`; npm: `11.16.0`.
- bcrypt `6.0.0`: module load and password hash succeeded; comparison accepted the original password and rejected an incorrect password.
- `npm ls --depth=0`: direct dependencies resolved, including Mongoose `9.13.6`, mongodb-memory-server `12.1.0`, bcrypt `6.0.0`, and Supertest `7.3.2`; Jest is removed.
- `package.json` and `package-lock.json` are synchronized.

## Dependency security remediation

The initial audit reported 8 vulnerabilities (2 moderate, 1 high, 5 critical); production-only reported 4 (1 high, 3 critical). A non-forced audit fix did not resolve the MongoDB driver or bcrypt install-chain findings. Nodemon was replaced with Node's built-in `node --watch` to remove the vulnerable minimatch branch without an override.

The approved major upgrades were applied: Mongoose `9.13.6`, mongodb-memory-server `12.1.0`, and bcrypt `6.0.0`. Jest 29 and Jest 30 both reproduced `MongooseServerSelectionError: Missing required sub-document 'driver' in the client metadata document` against the upgraded Mongoose driver. Migrating the same five cases to Node's built-in runner resolved the incompatibility; the replica-set test isolation remains.

Final audits:

- `npm audit --json`: **0 vulnerabilities** across 179 dependencies.
- `npm audit --omit=dev`: **0 vulnerabilities**.

No `npm audit fix --force` or overrides were used.

## Manual server verification

Not performed: no configured `backend/.env` MongoDB URI was available. Starting `node server.js` against an external or production database was not necessary for these isolated tests and was avoided. For manual verification, configure an approved local MongoDB URI in the ignored `backend/.env`, start with `cd backend; node server.js`, request `GET http://localhost:5000/api/health`, and stop with Ctrl+C.

## Phase 4 authentication and RBAC verification

The Phase 4 backend adds the User model, registration, login, `/api/auth/me`, HS256 JWT authentication, live database role/active-status checks, role middleware, and the environment-driven `npm run seed:admin` command. Registration and seed passwords enforce a 12-character minimum, upper/lowercase, digit and special-character requirements, and the bcrypt 72-byte UTF-8 limit. Password hashes are excluded from query results and API serialization.

The authentication suite verifies normalized registration, employee-only assignment despite injected role/status/hash fields, duplicate email handling, password hashing and validation, successful/failed login, password-free profiles, missing/invalid/expired/wrong-algorithm/wrong-signature/no-expiration tokens, all three database roles, role changes after token issuance, inactive-account rejection, and administrator seed idempotency/refusal cases. The five pre-existing health and error-handling tests remain unchanged.

Executed from `backend/` with the user-provided installed MongoDB binary configured through `MONGOMS_SYSTEM_BINARY`, `MONGOMS_VERSION=8.3.4`, and `MONGOMS_RUNTIME_DOWNLOAD=false`:

- `npm test`: **11 passed, 0 failed** (6 auth/RBAC/seed tests plus all 5 Phase 3 tests).
- `npm audit`: **0 vulnerabilities**.
- `npm audit --omit=dev`: **0 vulnerabilities**.
- `git diff --check`: **passed**.

No dependencies were installed or upgraded for Phase 4. No external or production MongoDB database was used. Manual server verification remains unperformed because no approved application `MONGO_URI` was configured.

## Phase 5 ticket management verification

Phase 5 adds transactional Ticket, Comment, Activity, and Counter models; atomic `RD-000001` numbering; owner/assigned-engineer/admin-scoped ticket APIs; status transitions, comments and activity history; admin user management with a serialized last-active-administrator guard; optimistic `If-Match` ticket versions; and aggregated role-scoped dashboard statistics.

Executed from the repository root with the installed MongoDB 8.3.4 executable configured through `MONGOMS_SYSTEM_BINARY`, `MONGOMS_VERSION=8.3.4`, and `MONGOMS_RUNTIME_DOWNLOAD=false`:

- `npm --prefix backend test`: **25 passed, 0 failed** (the 11 existing Phase 3/4 tests plus 14 Phase 5 tests), completed in **25.69 seconds**.
- `npm --prefix backend audit`: **0 vulnerabilities**.
- `npm --prefix backend audit --omit=dev`: **0 vulnerabilities**.
- `git diff --check`: verified after implementation.

New tests cover concurrent unique ticket numbering, ticket/activity transaction rollback, owner and engineer visibility, administrator assignment/reassignment to active engineers, valid and invalid lifecycle transitions, required resolution notes, close/reopen history, comment permissions, pagination/search/filter validation, stale-version conflicts, role-scoped dashboard aggregation, administrator user creation/status changes, concurrent last-administrator protection, CORS preflight acceptance for `If-Match`, browser exposure of `ETag`, rejection of an unapproved origin, and category creation-only behavior. The isolated MongoDB replica set was used; live MongoDB Atlas integration and frontend integration remain pending. No dependencies were installed or upgraded.

The final `git diff --check` passed after the CORS and category corrections.

## Phase 6 React frontend verification

The Phase 6 frontend uses React/Vite, Tailwind CSS, React Router, Axios, Lucide React, Recharts, React Context, React Hot Toast, Vitest, and React Testing Library. The UI is connected to the existing backend contracts; API responses and role-scoped ticket data are not replaced with production mock data.

Frontend checks executed from the repository root:

- `npm --prefix frontend test`: **16 tests passed, 0 failed** across six Vitest files.
- `npm --prefix frontend run lint`: **passed** with no lint warnings.
- `npm --prefix frontend run build`: **passed**; Vite emitted 397.11 kB initial JavaScript and a 457.78 kB lazy dashboard-chart bundle, both below its 500 kB warning threshold.
- `npm --prefix frontend audit`: **0 vulnerabilities**.
- `npm --prefix frontend audit --omit=dev`: **0 vulnerabilities**.
- `git diff --check`: **passed**.

The new frontend tests cover login and employee-registration validation (including bcrypt's 72-byte limit and no public role selection), protected and role-aware navigation, ticket creation and creation-only categories, ticket action visibility, ETag extraction and unchanged `If-Match` forwarding, stale-version reload handling, and dashboard loading, empty, and error states.

The complete backend regression command was also rerun with the installed MongoDB 8.3.4 executable configured through `MONGOMS_SYSTEM_BINARY`, `MONGOMS_VERSION=8.3.4`, and `MONGOMS_RUNTIME_DOWNLOAD=false`: `npm --prefix backend test` passed **25/25 tests** in **27.25 seconds**. Backend full and production-only audits each reported **0 vulnerabilities**. The run used the isolated in-memory replica set, not MongoDB Atlas or the application database.

The login and registration pages were inspected in the browser at desktop and 390 px mobile widths. The production build and automated test suite passed. Live browser-to-backend authentication/ticket flows and MongoDB Atlas integration remain unverified; configure an approved backend database and matching CORS origin to perform that integration check.

## Security references

- [MongoDB driver SRV validation advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c)
- [MongoDB driver timeout advisory](https://github.com/advisories/GHSA-77w5-j825-v4qm)
- [Mongoose 8-to-9 migration guide](https://mongoosejs.com/docs/migrating_to_9.html)
- [bcrypt 6.0.0 release notes](https://github.com/kelektiv/node.bcrypt.js/releases/tag/v6.0.0)
- [mongodb-memory-server 12.1.0 release notes](https://github.com/typegoose/mongodb-memory-server/releases/tag/v12.1.0)
