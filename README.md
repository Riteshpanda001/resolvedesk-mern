# ResolveDesk - IT Helpdesk & Cloud Incident Management System

ResolveDesk is a MERN application for employee IT support tickets and cloud incidents. The backend currently provides health checks and Phase 4 authentication/role-based access control; ticket-management endpoints are described in [docs/requirements.md](docs/requirements.md).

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
