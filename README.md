# ResolveDesk — IT Helpdesk & Cloud Incident Management System

[![Node.js 24](https://img.shields.io/badge/Node.js-24.x-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)

ResolveDesk is a MERN-stack application for recording and managing employee IT support requests and cloud incidents. Employees submit and follow tickets; IT Support Engineers work on tickets assigned to them; Administrators manage users, assignments, and service-desk views. Cloud incidents are entered by users and handled as tickets; ResolveDesk does **not** automatically monitor cloud services.

## Table of Contents

1. [Introduction](#1-introduction)
2. [Problem Statement](#2-problem-statement)
3. [Proposed Solution](#3-proposed-solution)
4. [Project Overview](#4-project-overview)
5. [Live Demo and Repository](#5-live-demo-and-repository)
6. [Key Features](#6-key-features)
7. [User Roles and Permissions](#7-user-roles-and-permissions)
8. [System Architecture](#8-system-architecture)
9. [Technology Stack](#9-technology-stack)
10. [Folder Structure](#10-folder-structure)
11. [Application Workflow](#11-application-workflow)
12. [Database Design](#12-database-design)
13. [REST API](#13-rest-api)
14. [Security](#14-security)
15. [Screenshots and Functional Walkthrough](#15-screenshots-and-functional-walkthrough)
16. [Installation](#16-installation)
17. [Environment Variables](#17-environment-variables)
18. [Testing and Quality Assurance](#18-testing-and-quality-assurance)
19. [Challenges and Solutions](#19-challenges-and-solutions)
20. [Code0 and AI-Assisted Development](#20-code0-and-ai-assisted-development)
21. [Production Deployment](#21-production-deployment)
22. [Limitations and Future Enhancements](#22-limitations-and-future-enhancements)
23. [Author](#23-author)

## 1. Introduction

ResolveDesk brings IT support requests and manually reported cloud incidents into one workflow. It gives employees a place to submit and follow requests, engineers a queue of their assigned work, and administrators tools for ticket oversight and account management.

The application uses MongoDB, Express, React, and Node.js (MERN), with a React/Vite frontend and a REST API. Its scope is ticket intake and coordination—not automated observability or incident detection.

## 2. Problem Statement

When requests arrive through separate messages, email, or conversations, details and updates can become scattered. Without centralized tracking, it is harder to assign work consistently, prioritize requests, see progress, and establish accountability for follow-up. These gaps affect productivity for requesters and support teams alike.

Cloud incidents have the same coordination problem: a support team needs a record of the report, affected service, ownership, status, and resolution. If cloud issues are tracked separately or informally, their progress is difficult to see alongside other support work. ResolveDesk records cloud incidents as tickets; it does not detect them automatically.

## 3. Proposed Solution

ResolveDesk provides a shared ticket lifecycle with role-scoped views and actions. A ticket records its type, category, priority, severity, description, affected service, owner, and (when assigned) engineer. Comments and an activity history keep updates with the ticket. Version checks help prevent one person from silently overwriting another person's concurrent ticket change.

The application combines a React single-page interface, an Express API, and MongoDB persistence. Backend authorization and validation are authoritative; hiding a button in the UI is not an access-control mechanism.

## 4. Project Overview

- **Roles:** Employee, IT Support Engineer (`support_engineer` in the API), and Administrator.
- **Data flow:** the browser calls the REST API with a bearer JWT; the API authenticates the current user, checks role and ticket ownership/assignment, validates input, and reads or writes MongoDB.
- **Value:** one record for requests, ownership, status, comments, and history; dashboards are scoped to the signed-in user's access.
- **Scope:** account authentication and administration, ticket creation and management, comments, activity history, filtering, and role-specific dashboards. Cloud incidents are user-reported records, not an automated monitoring integration.

## 5. Live Demo and Repository

| Resource | Link |
| --- | --- |
| GitHub repository | [Riteshpanda001/resolvedesk-mern](https://github.com/Riteshpanda001/resolvedesk-mern) |
| Frontend (Vercel) | [resolvedesk-mern.vercel.app](https://resolvedesk-mern.vercel.app/) |
| Backend (Render) | [resolvedesk-mern.onrender.com](https://resolvedesk-mern.onrender.com/) |
| API base | [resolvedesk-mern.onrender.com/api](https://resolvedesk-mern.onrender.com/api) |
| Health endpoint | [resolvedesk-mern.onrender.com/api/health](https://resolvedesk-mern.onrender.com/api/health) |

**URL check — 2026-12-25:** the frontend returned HTTP 200. The health endpoint returned HTTP 200 with `status: "ok"` and `database: "connected"`. These checks confirm that the URLs responded at that time; they do not verify sign-in, ticket workflows, frontend-to-backend requests, CORS behavior, or other production features.

Render's free-tier service may spin down while idle. The first request after inactivity can take longer while the service starts; allow for a cold start when opening the demo.

## 6. Key Features

**Employee**
- Register an employee account, create IT support or cloud incident tickets, and view, update, comment on, close, or reopen own tickets when their status permits.
- Follow ticket status, resolution, comments, and activity history.

**IT Support Engineer**
- View and update tickets assigned to the signed-in engineer.
- Start assigned work, add comments, and resolve in-progress tickets with resolution notes.

**Administrator**
- View all tickets and service-desk dashboard data; assign or reassign tickets to active engineers.
- Create support-engineer or administrator accounts, change roles or account activity, and manage tickets.
- The backend prevents deactivating or demoting the last active administrator.

**Shared capabilities**
- Filter, search, sort, and paginate ticket lists; display status, priority, severity, category, and request type.
- Keep activity records with ticket changes and comments.
- Use optimistic ticket-version checks (`ETag` / `If-Match`) to detect stale updates.
- View dashboards scoped to the caller's tickets, with additional service-desk metrics for administrators.

## 7. User Roles and Permissions

The following reflects backend authorization and service checks, not just frontend navigation.

| Capability | Employee | IT Support Engineer | Administrator |
| --- | --- | --- | --- |
| Register | Public registration creates an active employee only | No public registration | Created through admin seed or by an administrator |
| Create ticket | Yes | No | Yes |
| List and view tickets | Own tickets only | Tickets assigned to them only | All tickets |
| Edit ticket fields | Own tickets in `open` or `assigned` | Assigned tickets in `assigned` or `in_progress` | All tickets |
| Assign or reassign | No | No | Yes; active engineers only, on open/assigned tickets |
| Start work / resolve | No | Assigned ticket; resolve requires notes | Yes, subject to valid status transition |
| Close / reopen | Own resolved ticket / own resolved or closed ticket | No | Yes, subject to valid status transition |
| Comment and view history | Own tickets | Assigned tickets | All tickets |
| Manage users and roles | No | No | Yes |
| Dashboard | Own ticket statistics | Assigned ticket statistics | Service-desk metrics and user/workload information |

### Role relationships

```mermaid
flowchart LR
    Employee["Employee"]
    Admin["Administrator"]
    Engineer["IT Support Engineer"]
    Ticket["Ticket"]
    Accounts["User accounts"]

    Employee -->|"registers publicly; submits own tickets"| Ticket
    Admin -->|"assigns active engineers; oversees"| Ticket
    Ticket -->|"assigned to"| Engineer
    Engineer -->|"works, comments, resolves"| Ticket
    Admin -->|"creates managed accounts; changes roles/status"| Accounts
```

Employees submit tickets, administrators manage users and ticket assignments, and engineers work tickets assigned to them. Backend ticket scope and role checks enforce these relationships.

## 8. System Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React SPA"]
    Vercel["Vercel<br/>static frontend"]
    API["Render<br/>Express REST API"]
    Middleware["Helmet · CORS · JSON limit<br/>authentication · validation · rate limit"]
    Routes["Routes and controllers"]
    Services["Ticket, user, and dashboard services"]
    Mongo["MongoDB<br/>Atlas or replica set"]

    Browser --> Vercel
    Browser -->|"HTTPS / JSON<br/>Bearer JWT, ETag / If-Match"| API
    API --> Middleware
    Middleware --> Routes
    Routes --> Services
    Services -->|"Mongoose queries and transactions"| Mongo
    Mongo --> Services
    Services --> Routes
    Routes --> API
```

**Request lifecycle:** the browser sends a request to `/api`; Express applies security and request middleware, then routes it to validation, authentication/role checks as applicable, a controller, and a service. Services enforce database-backed ticket scope and perform MongoDB operations. The API returns a JSON response; versioned ticket responses include an `ETag` for a later conditional mutation. The public health route reports HTTP 200 when MongoDB is connected and HTTP 503 when it is not.

## 9. Technology Stack

| Technology | Layer | Purpose |
| --- | --- | --- |
| Node.js 24, npm | Runtime/tooling | Backend runtime and package scripts |
| Express 4 | Backend | HTTP API, middleware, route handling |
| MongoDB, Mongoose 9 | Persistence | Document storage, schemas, indexes, and transactions |
| React 19, React Router 7 | Frontend | User interface and client-side routes |
| Vite 8, Tailwind CSS 4 | Frontend tooling/styles | Development server, production build, utility styling |
| Axios | Frontend/API client | Requests to the backend API |
| Recharts, Lucide React, React Hot Toast | Frontend UI | Dashboard charts, icons, and notifications |
| JSON Web Token, bcrypt 6 | Authentication | HS256 bearer tokens and password hashing |
| Express Validator | Backend validation | Request field and query validation |
| Helmet, CORS, express-rate-limit | Backend middleware | Security headers, origin policy, and authentication-route rate limiting |
| `node:test`, Supertest | Backend tests | API tests against an isolated MongoDB replica set |
| Vitest, Testing Library, jsdom | Frontend tests | Component and interaction tests in a simulated browser |
| oxlint | Frontend quality | JavaScript/JSX linting |

## 10. Folder Structure

The tree below summarizes tracked project files. Expand for the source layout.

<details>
<summary>Show repository structure</summary>

```text
ResolveDesk/
├── README.md
├── backend/
│   ├── .env.example           # Backend configuration template (placeholders)
│   ├── package.json           # Backend scripts and dependencies
│   ├── package-lock.json
│   ├── app.js                 # Express middleware and route wiring
│   ├── server.js              # Database connection, listener, shutdown
│   ├── config/                # Environment and MongoDB connection
│   ├── constants/             # Role and ticket enum values
│   ├── controllers/           # HTTP request/response handlers
│   ├── middleware/            # Auth, role checks, validation, errors
│   ├── models/                # User, Ticket, Comment, Activity, Counter
│   ├── routes/                # Auth, health, ticket, user, dashboard APIs
│   ├── seeds/                 # Initial administrator seed
│   ├── services/              # Ticket, user, dashboard business logic
│   ├── tests/                 # Node test runner and Supertest coverage
│   ├── utils/                 # Responses, errors, password and counter helpers
│   └── validators/            # Authentication and ticket request validation
├── docs/
│   ├── architecture.md        # Architecture, schema, API, and lifecycle notes
│   ├── code0-experience.md    # Recorded Code0 and implementation attribution
│   ├── requirements.md        # Functional and non-functional requirements
│   ├── testing-report.md      # Recorded test, audit, and integration evidence
│   └── screenshots/           # 11 application screenshots documented below
└── frontend/
    ├── .env.example           # Public API URL template
    ├── package.json           # Frontend scripts and dependencies
    ├── package-lock.json
    ├── index.html
    ├── vercel.json            # SPA route rewrite
    ├── vite.config.js         # Vite and Vitest configuration
    ├── public/                # Static favicon
    └── src/
        ├── App.jsx            # Browser routes
        ├── main.jsx           # React entry point
        ├── index.css
        ├── components/        # Forms, tables, charts, shared UI
        ├── constants/         # Frontend role and ticket values
        ├── context/           # Authentication/session state
        ├── hooks/             # Authentication hook
        ├── layouts/           # Authenticated application shell
        ├── pages/             # Dashboards, tickets, login, user management
        ├── routes/            # Authentication and role guards
        ├── services/          # HTTP, auth, ticket, user, dashboard APIs
        ├── tests/             # Vitest frontend tests
        └── utils/              # Formatting and UI permission helpers
```

</details>

## 11. Application Workflow

```mermaid
stateDiagram-v2
    [*] --> open: employee or administrator creates ticket
    open --> assigned: administrator assigns active engineer
    assigned --> assigned: administrator reassigns
    assigned --> in_progress: assigned engineer or administrator starts work
    in_progress --> resolved: assigned engineer or administrator resolves with notes
    resolved --> closed: ticket owner or administrator closes
    resolved --> open: ticket owner or administrator reopens
    closed --> open: ticket owner or administrator reopens
    note right of open: Reopen clears assignment and resolution fields; history remains
```

Valid statuses are `open`, `assigned`, `in_progress`, `resolved`, and `closed`. Other transitions are rejected with HTTP 409. Reopening sets the ticket to `open` and clears `assignedTo`, `resolutionNotes`, `resolvedAt`, and `closedAt`; comments and prior activity records are retained. There is no separate unassign endpoint: reopening is the lifecycle action that clears the current assignment.

**Example — report to closure:** an employee submits a ticket, which starts as `open`. An administrator assigns it to an active engineer (`assigned`). The engineer starts work (`in_progress`), records resolution notes and resolves it (`resolved`), then the employee or administrator closes it (`closed`). Each ticket mutation is version-checked and recorded in activity history.

### End-to-end ticket sequence

```mermaid
sequenceDiagram
    actor Employee
    participant UI as React SPA
    participant API as Express API
    participant DB as MongoDB replica set
    actor Admin as Administrator
    actor Engineer as IT Support Engineer

    Employee->>UI: Submit ticket
    UI->>API: POST /api/tickets with bearer token
    API->>API: Authenticate, authorize, validate
    API->>DB: Transaction: increment counter, create ticket and activity
    DB-->>API: Open ticket, version 0
    API-->>UI: 201 Created, ETag "0"
    Admin->>UI: Assign active engineer
    UI->>API: POST /api/tickets/:id/assign with latest If-Match
    API->>DB: Check role, engineer and version; update ticket and activity
    DB-->>API: Assigned ticket, next version
    API-->>UI: Updated ticket and ETag
    Engineer->>UI: Start work and resolve with notes
    UI->>API: PATCH /api/tickets/:id/status with latest If-Match
    API->>DB: Validate transition; update ticket and activity
    DB-->>API: Resolved ticket, next version
    API-->>UI: Updated ticket and ETag
    Employee->>UI: Close resolved ticket
    UI->>API: POST /api/tickets/:id/close with latest If-Match
    API->>DB: Check owner and version; close ticket and record activity
    DB-->>API: Closed ticket, next version
    API-->>UI: Closed ticket and latest ETag
```

The sequence follows the implemented create → assign → start/resolve → close path. Versioned mutations use the latest ETag, and ticket updates and their activity records are committed transactionally.

## 12. Database Design

MongoDB stores five collections. Mongoose timestamps are enabled for User and Ticket; Comment and Activity have immutable creation timestamps.

| Collection | Main fields | Purpose |
| --- | --- | --- |
| `User` | `name`, unique normalized `email`, bcrypt `password` (excluded from normal queries/JSON), `department`, `role`, `isActive`, `createdAt`, `updatedAt` | Accounts and current authorization role |
| `Ticket` | `ticketNumber`, `title`, `description`, `type`, `category`, `priority`, `severity`, `status`, `createdBy`, `assignedTo`, `affectedService`, `resolutionNotes`, `resolvedAt`, `closedAt`, `__v`, timestamps | Support request or manually entered cloud incident |
| `Comment` | `ticket`, `author`, `body`, `createdAt` | Discussion attached to a ticket |
| `Activity` | `ticket`, `actor`, `action`, `before`, `after`, `createdAt` | Ticket and comment audit history |
| `Counter` | `_id`, `sequence` | Transactional ticket numbering and serialized administrative guard |

Ticket numbers use a transactional atomic counter and the format `RD-000001`; a unique index is the final collision safeguard. The `Counter` collection uses `ticket-number` for numbering and `active-admin-guard` to serialize administrator role/status changes with engineer assignment checks. Ticket changes and their activity entries, and comments and their activity entries, are written in the same MongoDB transaction. Ticket mutations compare and increment the version (`__v`) to detect concurrent changes.

MongoDB transactions require a replica set. Use MongoDB Atlas or a configured local one-member replica set. A standalone MongoDB server does not support the transactions required by the application.

```mermaid
erDiagram
    USER ||--o{ TICKET : creates
    USER o|--o{ TICKET : assigned_to
    TICKET ||--o{ COMMENT : has
    USER ||--o{ COMMENT : authors
    TICKET ||--o{ ACTIVITY : records
    USER ||--o{ ACTIVITY : performs
    COUNTER {
        string _id
        number sequence
    }
    USER {
        ObjectId _id
        string name
        string email
        string password
        string department
        string role
        boolean isActive
    }
    TICKET {
        ObjectId _id
        string ticketNumber
        string title
        string type
        string category
        string priority
        string severity
        string status
        ObjectId createdBy
        ObjectId assignedTo
        number version
    }
    COMMENT {
        ObjectId _id
        ObjectId ticket
        ObjectId author
        string body
        date createdAt
    }
    ACTIVITY {
        ObjectId _id
        ObjectId ticket
        ObjectId actor
        string action
        mixed before
        mixed after
        date createdAt
    }
```

## 13. REST API

All API paths below are relative to `https://resolvedesk-mern.onrender.com` in production or the configured local backend origin. Protected endpoints require `Authorization: Bearer <token>`. List endpoints default to page 1 and 20 items; the maximum page size is 100. Query fields and request fields are validated and allowlisted.

| Method | Endpoint | Purpose | Access | Requirements |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Report API/database health | Public | HTTP 200 when connected; HTTP 503 otherwise |
| `POST` | `/api/auth/register` | Register an employee | Public | `name`, `email`, `password`, `department`; role/status are set by server |
| `POST` | `/api/auth/login` | Sign in | Public | `email`, `password`; returns bearer token and password-free user |
| `GET` | `/api/auth/me` | Get current profile | Authenticated | Bearer token; profile is loaded from current database user |
| `GET` | `/api/tickets` | List accessible tickets | Any authenticated role; results are role-scoped | Supports pagination, `q`, `status`, `type`, `priority`, `severity`, `category`, `sortBy`, `sortOrder` |
| `POST` | `/api/tickets` | Create ticket | Employee or administrator | Required title, description, type, category |
| `GET` | `/api/tickets/:id` | Get ticket details | Authenticated; owner, assigned engineer, or administrator | Inaccessible tickets are not returned |
| `PATCH` | `/api/tickets/:id` | Edit allowed ticket fields | Owner (open/assigned), assigned engineer (assigned/in progress), or administrator | `If-Match` required |
| `POST` | `/api/tickets/:id/assign` | Assign/reassign engineer | Administrator | `{ "engineerId": "<active-engineer-id>" }`; `If-Match` required |
| `PATCH` | `/api/tickets/:id/status` | Start or resolve work | Assigned engineer or administrator | `If-Match`; resolution needs `resolutionNotes` |
| `POST` | `/api/tickets/:id/close` | Close a resolved ticket | Ticket owner or administrator | `If-Match` |
| `POST` | `/api/tickets/:id/reopen` | Reopen resolved/closed ticket | Ticket owner or administrator | `If-Match` |
| `GET` | `/api/tickets/:id/comments` | List comments | Authenticated; ticket owner, assigned engineer, or administrator | Paginated |
| `POST` | `/api/tickets/:id/comments` | Add comment | Owner, assigned engineer, or administrator | `{ "body": "..." }` |
| `GET` | `/api/tickets/:id/activity` | List ticket history | Authenticated; ticket owner, assigned engineer, or administrator | Paginated |
| `GET` | `/api/users` | Search/list users | Administrator | Paginated, filterable, sortable |
| `GET` | `/api/users/:id` | Get a user | Administrator | Valid user ID |
| `POST` | `/api/users` | Create managed account | Administrator | Creates support engineer or administrator |
| `PATCH` | `/api/users/:id` | Change role/account activity | Administrator | Last active administrator is protected |
| `GET` | `/api/dashboard/stats` | Get dashboard aggregates | Any authenticated role | Statistics are scoped by role |

Ticket types are `it_support` and `cloud_incident`; categories are `hardware`, `software`, `network`, `account_access`, `cloud_infrastructure`, and `other`. Priority and severity values are `low`, `medium`, `high`, and `critical`. Category and type are selected at creation; ticket updates accept only title, description, priority, severity, and affected service.

### Conditional ticket updates

The ticket detail and create responses include an `ETag` such as `"0"`. For ticket update, assignment, status change, close, or reopen, send the latest value in `If-Match`. A missing header returns HTTP 428; an invalid value is rejected; a stale version returns HTTP 409. CORS allows `If-Match` and exposes `ETag`. Comments do not use ticket-version preconditions.

<details>
<summary>Show sanitized request examples</summary>

Create a ticket:

```http
POST /api/tickets
Authorization: Bearer <employee-jwt>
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

Assign it (use a real ticket and active engineer ID from the deployment):

```http
POST /api/tickets/<ticket-id>/assign
Authorization: Bearer <administrator-jwt>
If-Match: "0"
Content-Type: application/json

{ "engineerId": "<active-engineer-id>" }
```

Resolve and close:

```http
PATCH /api/tickets/<ticket-id>/status
Authorization: Bearer <engineer-jwt>
If-Match: "<latest-version>"
Content-Type: application/json

{ "status": "resolved", "resolutionNotes": "Service restored and verified." }
```

```http
POST /api/tickets/<ticket-id>/close
Authorization: Bearer <employee-jwt>
If-Match: "<latest-version>"
```

`<...>` values are placeholders, not credentials or valid database identifiers. Do not paste real tokens into documentation or source control.

</details>

## 14. Security

Mechanisms present in the code:

- Passwords are validated, hashed with bcrypt cost 12, excluded from normal user queries, and removed from JSON responses.
- JWTs use HS256 with an expiration. Protected requests reload the user from MongoDB and reject missing, inactive, or deleted accounts; authorization uses the current database role.
- Public registration always creates an active employee. Request validators and field allowlists reject unsupported fields; IDs, enums, sort fields, filters, and pagination are validated.
- Ticket queries enforce owner/assignee/admin scope in backend database queries. The last active administrator cannot be demoted or deactivated.
- Helmet sets security-related HTTP headers. CORS is restricted to the configured origin, allows `If-Match`, and exposes `ETag`.
- The authentication routes have a configurable rate limit. JSON request size is configurable.
- Proxy trust is disabled by default. A hop count can be configured only after the real production proxy chain is verified.
- API errors are returned through centralized error handling; internal error details are not exposed in production responses.

The frontend keeps the JWT in tab-scoped `sessionStorage`. This avoids persistent `localStorage` storage but does **not** prevent JavaScript running in the page from accessing the token. These controls are not a claim that the application is fully secure, and no penetration test is claimed.

### Authentication and role-based access flow

```mermaid
flowchart TD
    Request["Protected API request"] --> HasToken{"Bearer token present?"}
    HasToken -- No --> Unauthorized["401 Unauthorized"]
    HasToken -- Yes --> Verify["Verify HS256 signature, expiry, subject and expiry claim"]
    Verify --> Valid{"Token valid?"}
    Valid -- No --> Unauthorized
    Valid -- Yes --> Lookup["Load current user from MongoDB"]
    Lookup --> Active{"User exists and is active?"}
    Active -- No --> Unauthorized
    Active -- Yes --> Checks["Apply current database role, request validation and ticket-scope checks"]
    Checks --> Allowed{"Request permitted and valid?"}
    Allowed -- No --> Rejected["Return route-appropriate 400, 403, 404 or 409"]
    Allowed -- Yes --> Handler["Run authorized route handler"]
    Handler --> Response["Return API response"]
```

Authentication reloads the active user on each protected request, and authorization uses the database role rather than trusting the role in the browser. Ticket services additionally apply owner/assignee scope; client-side route guards do not replace these backend checks.

## 15. Screenshots and Functional Walkthrough

These are the 11 tracked screenshots. They show captured UI and sample content, not proof of production behavior. The files do not establish whether they were captured locally or against production, so their environment is **unknown**.

### 01 — Login

![ResolveDesk login screen](docs/screenshots/01-login.png)

Shows the sign-in form and link to employee registration. It is used to start a session; the React page submits credentials to the auth API, which returns a JWT and profile.

### 02 — Employee registration

![Employee registration screen](docs/screenshots/02-register.png)

Shows name, work email, department, and password inputs, plus text that registration creates an employee account. It is used for public employee onboarding; backend validation enforces password policy and assigns the employee role.

### 03 — Administrator dashboard

![Administrator dashboard](docs/screenshots/03-admin-dashboard.png)

Shows ticket/user summary cards, ticket status and priority charts, recent tickets, and activity. Administrators use it for service-desk overview; the page consumes role-scoped dashboard and ticket API data.

### 04 — User management

![Administrator user management](docs/screenshots/04-user-management.png)

Shows user search, role and status filters, account rows, role selectors, and account controls. Administrators use it to manage accounts; the UI calls admin-only user APIs and backend checks protect the last active administrator.

### 05 — All tickets

![Administrator ticket list](docs/screenshots/05-all-tickets.png)

Shows a ticket list with search, status/type/priority/severity/category filters, sorting, and pagination. Administrators use it to locate and manage tickets; the frontend sends validated filters to the role-scoped ticket-list API.

### 06 — Ticket details

![Ticket details](docs/screenshots/06-ticket-details.png)

Shows a cloud incident summary, status and severity, service, creator/assignee information, an assignment action, activity, and comments. It is the shared detail view; the page reads ticket, comment, and activity APIs and uses the returned ETag for versioned mutations.

### 07 — Ticket creation

![Ticket creation form](docs/screenshots/07-create-ticket.png)

Shows title, description, request type, category, priority, severity, and affected-service fields. Employees and administrators use the form to submit tickets; its fields align with backend creation validation.

### 08 — Engineer dashboard

![Engineer dashboard](docs/screenshots/08-engineer-dashboard.png)

Shows assigned, awaiting-work, in-progress, and critical-ticket counts, with ticket/activity views. Engineers use it to review assigned work; the dashboard API scopes ticket aggregates to the current engineer.

### 09 — Employee dashboard

![Employee dashboard](docs/screenshots/09-employee-dashboard.png)

Shows the employee's ticket counts, status chart, recent tickets, and activity. Employees use it to follow their own requests; the dashboard API scopes results to tickets they created.

### 10 — Restricted ticket view

![Restricted ticket access message](docs/screenshots/10-access-protection.png)

Shows a ticket-unavailable message in an engineer view. It illustrates the UI state when a ticket cannot be loaded; authorization is enforced by backend ticket-scope queries, and the screenshot alone is not a security test.

### 11 — Ticket filters

![Ticket filters and sorting](docs/screenshots/11-ticket-filters.png)

Shows selected status, type, priority, severity, category, and sort controls on an employee ticket list. Employees use the controls to narrow their own list; the frontend sends filter and pagination state to the ticket-list API.

**Privacy review:** no passwords, bearer tokens, or API/database credentials are visible in the inspected images. Several show names and email addresses (for example, account rows); confirm they are synthetic demo data and redact them before public use if they identify real people.

## 16. Installation

Requirements: Node.js 24.x, npm, and MongoDB configured as a replica set. Use MongoDB Atlas or a local one-member replica set; a standalone MongoDB server does not support the application's transactions.

**Backend terminal** (from the repository root):

```powershell
Set-Location .\backend
if (-not (Test-Path .\.env)) { Copy-Item .\.env.example .\.env }
# Edit .env locally with a replica-set MONGO_URI, a JWT_SECRET of at least 32 bytes,
# and CORS_ORIGIN=http://localhost:5173. Do not share or commit .env.
npm install
npm start
```

The API defaults to `http://localhost:5000/api`.

**Frontend terminal** (from the repository root):

```powershell
if (-not (Test-Path .\frontend\.env.local)) {
  Copy-Item .\frontend\.env.example .\frontend\.env.local
}
Set-Location .\frontend
npm install
npm run dev
```

Vite defaults to `http://localhost:5173`; configure `VITE_API_BASE_URL` in `frontend/.env.local` if the backend uses another API root. `VITE_` values are shipped to the browser and must not contain secrets.

**Create the initial administrator:** set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_DEPARTMENT`, and `MONGO_URI` in the backend environment, then run this from `backend/`:

```powershell
npm run seed:admin
```

The seed can be rerun for the same administrator. It refuses to promote an existing non-administrator or create a second administrator. Do not use real credentials in examples or screenshots.

## 17. Environment Variables

The names below come from the tracked environment examples and backend configuration. Replace template values locally; never commit secrets.

### Backend (`backend/.env`)

| Variable | Purpose | Default/example |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | HTTP listener port | `5000` |
| `CORS_ORIGIN` | Single allowed frontend origin | `http://localhost:5173` |
| `MONGO_URI` | MongoDB replica-set connection string | Local replica-set example in `backend/.env.example`; use Atlas or configured local replica set |
| `JWT_SECRET` | HS256 signing secret | Placeholder only; use a random value of at least 32 bytes |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `JSON_REQUEST_LIMIT` | JSON request body size limit | `10kb` |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Authentication rate-limit window | `900000` milliseconds |
| `AUTH_RATE_LIMIT_MAX` | Requests per window for auth routes | `100` |
| `TRUST_PROXY_HOPS` | Express proxy trust setting | `0` (disabled); only set `1`–`5` after verifying deployed proxy hops |
| `ADMIN_NAME` | Seeded administrator name | Placeholder |
| `ADMIN_EMAIL` | Seeded administrator email | Placeholder |
| `ADMIN_PASSWORD` | Seeded administrator password | Placeholder; must pass password validation |
| `ADMIN_DEPARTMENT` | Seeded administrator department | Placeholder |
| `MONGOMS_SYSTEM_BINARY` | Installed MongoDB executable for tests | Empty in example; backend tests require an installed binary path |
| `MONGOMS_DOWNLOAD_DIR` | Optional test-binary directory | Empty in example |
| `MONGOMS_RUNTIME_DOWNLOAD` | Test binary download behavior | `false` in example |
| `MONGOMS_DISABLE_POSTINSTALL` | Test binary postinstall behavior | `1` in example |

The `MONGOMS_*` variables configure the in-memory test replica set, not the application database connection. Tests use a generated isolated test URI and do not use `MONGO_URI`.

### Frontend (`frontend/.env.local`)

| Variable | Purpose | Default/example |
| --- | --- | --- |
| `VITE_API_BASE_URL` | API root used by the browser | `http://localhost:5000/api` |

## 18. Testing and Quality Assurance

**Local checks run for this README — 2026-12-25**

| Check | Result |
| --- | --- |
| Backend tests (`npm --prefix backend test`) | 31 passed, 0 failed; Node.js `v24.18.0`, npm `11.16.0`, isolated one-member in-memory replica set using the installed MongoDB 8.3.4 binary |
| Frontend tests (`npm --prefix frontend test`) | 19 passed, 0 failed, across 7 test files |
| Frontend lint (`npm --prefix frontend run lint`) | Passed; no lint diagnostics |
| Frontend production build | Passed; generated outside the repository to avoid changing tracked or generated workspace files |

The backend test run emitted the express-rate-limit diagnostic expected by the regression test that sends an untrusted `X-Forwarded-For` header while proxy trust is disabled. The test passed and verifies forwarded addresses are not trusted by default.

Backend tests use Node's built-in `node:test` runner and Supertest with an isolated replica-set database. Coverage areas include auth and current-role checks, request validation, ticket scope and lifecycle, concurrent ticket versions, transactional activity, assignment, comments, admin safeguards, dashboard scoping, proxy trust, and health/error handling. Frontend tests use Vitest and Testing Library for auth pages, navigation, dashboard states, ticket forms/lists, and ETag conflict behavior.

From the repository root in PowerShell, use an installed MongoDB binary for the backend's isolated test replica set (adjust the path if MongoDB is installed elsewhere):

```powershell
$env:MONGOMS_SYSTEM_BINARY = 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe'
$env:MONGOMS_VERSION = '8.3.4'
$env:MONGOMS_RUNTIME_DOWNLOAD = 'false'
$env:MONGOMS_DISABLE_POSTINSTALL = '1'
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

**Previously reported, not rerun for this README:** `docs/testing-report.md` records zero findings in backend and frontend full and production-only npm audits. No coverage percentage is reported because no coverage report was used here.

**Production testing:** the frontend and health URLs were reachability-checked on 2026-12-25 (see [Live Demo](#5-live-demo-and-repository)). No production sign-in, ticket workflow, CORS integration, or browser refresh test was run as part of this README update.

## 19. Challenges and Solutions

| Challenge | Cause and solution | Evidence / remaining limits |
| --- | --- | --- |
| MongoDB test-binary compatibility | The test replica set uses an explicitly installed MongoDB binary with runtime downloads disabled instead of relying on a binary download/version match. | `backend/tests/setup.js` requires `MONGOMS_SYSTEM_BINARY`; the current isolated backend test run passed with MongoDB 8.3.4. |
| Test-runner and Mongoose compatibility | The recorded development history reports Jest/Mongoose driver metadata failures; the project uses Node's built-in `node:test` runner with Supertest instead. | `backend/package.json` and the current 31-test run verify the present setup. |
| Administrator seed environment mapping | The seed normalizes its configuration and the regression suite checks configuration sourced from `process.env`, guarding against a mismatch between environment names and seed fields. | `backend/config/env.js`, `backend/seeds/seedAdmin.js`, and `backend/tests/seedAdminConfig.test.js`. |
| Concurrent updates and administrator safeguards | Ticket mutations compare the expected `__v` within a transaction and return 409 when stale. A transactional guard serializes the last-active-administrator check with relevant account/assignment changes. | Backend regression tests cover stale versions, transaction rollback, and concurrent administrator changes. |
| Browser ETag / CORS integration | The API explicitly permits `If-Match` and exposes `ETag` in CORS responses. | Backend test covers CORS preflight and response headers; no production browser integration test was run for this README. |
| Dashboard async test timing | The recorded report describes a test that read metrics before the effect-driven dashboard load completed; it was changed to await loaded metrics and chart empty state while retaining a separate loading-state test. | `docs/testing-report.md` records repeated targeted runs and the full frontend suite; the current frontend suite passed. |
| Atlas DNS/network and production database access | The test suite avoids external databases. The historical testing report records Atlas connectivity as a prior integration result, but does not provide enough evidence to identify a specific DNS/network failure and remediation. | The live health endpoint reported MongoDB connected on 2026-12-25. That proves a database connection for the health check at that moment only, not full application behavior. |

## 20. Code0 and AI-Assisted Development

The [Code0 experience log](docs/code0-experience.md) records activity and attribution by phase. It describes Code0 assistance with requirements/architecture planning, backend foundation and dependency review, while explicitly attributing later authentication, ticket, frontend, and integration corrections to GitHub Copilot. The log also records Code0 execution blockers, including unavailable task-start/task-complete tools; Code0 is not credited with work it did not execute.

This attribution is based on the project log, not an independent verification of each historical action. GitHub Copilot and Code0 are separate tools and are not presented as interchangeable contributors.

## 21. Production Deployment

Deployment configuration reflected in the repository:

| Service | Configuration |
| --- | --- |
| Vercel frontend | Project root `frontend`; build `npm run build`; output `dist`; set public `VITE_API_BASE_URL` to the backend API root |
| Render backend | Service root `backend`; build `npm install`; start `npm start`; set `PORT` through the service environment |
| MongoDB Atlas | Use a replica-set connection string for `MONGO_URI`; configure Atlas network access to permit the backend service's actual outbound connection |

### Production deployment architecture

```mermaid
flowchart LR
    User["User browser"]
    Vercel["Vercel<br/>React/Vite static SPA"]
    Render["Render<br/>Express API"]
    Atlas["MongoDB Atlas<br/>replica set"]

    User -->|"HTTPS: load app and assets"| Vercel
    User -->|"HTTPS: API calls with bearer JWT"| Render
    Render -->|"MONGO_URI over TLS<br/>allowlisted network access"| Atlas
    Render -->|"JSON responses"| User
```

Vercel serves the frontend, the browser sends API requests directly to the Render backend, and Render connects to Atlas using `MONGO_URI`. The configured frontend origin must match backend CORS, while Atlas network access must separately permit the backend's outbound connection.

Set `CORS_ORIGIN` on the backend to the exact deployed frontend origin. Atlas network allowlisting is separate from CORS: verify the current Render egress/network requirements for the selected service and do not assume a fixed IP or open access to `0.0.0.0/0`. Keep `JWT_SECRET` private and do not place secrets in Vercel `VITE_` variables.

`frontend/vercel.json` rewrites client-side routes to `index.html`. Verify a nested ticket route can be opened and refreshed while Vercel continues serving static JS, CSS, and favicon assets correctly. The health endpoint should return HTTP 200 when the backend is connected to MongoDB; it returns HTTP 503 when the database is unavailable.

Render free-tier services can spin down when idle, causing cold starts. Free-tier CPU, memory, storage, build, and database limits vary by provider and plan; check current Vercel, Render, and MongoDB Atlas terms rather than relying on static quota claims. The URL response checks above do not verify direct-route refresh, authentication, full API proxying, rate-limit behavior, or all deployment settings. Render proxy-hop count has not been independently established; keep `TRUST_PROXY_HOPS=0` until the actual ingress chain is verified.

## 22. Limitations and Future Enhancements

**Current limitations**
- Cloud incidents are entered manually; there is no automated AWS/Azure/cloud monitoring integration or alert detection.
- No password-reset workflow, file attachments, or real-time notifications are implemented.
- Dashboards provide current role-scoped summaries; advanced analytics and service-level agreement tracking are not implemented.
- The application is not documented as a multi-organization service.

**Possible future enhancements (not implemented):** email notifications, SLA tracking, attachments, cloud monitoring integration, real-time notifications, advanced analytics, and multi-organization support.

## 23. Author

**Ritesh Kumar Panda**<br>
B.Tech Computer Science and Engineering, NIST University, Berhampur

- GitHub: [github.com/Riteshpanda001](https://github.com/Riteshpanda001)
- Portfolio: [ritesh-panda.vercel.app](https://ritesh-panda.vercel.app/)

---

Additional project documentation: [Requirements](docs/requirements.md) · [Architecture](docs/architecture.md) · [Testing report](docs/testing-report.md) · [Code0 experience](docs/code0-experience.md)
