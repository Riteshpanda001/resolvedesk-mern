# ResolveDesk frontend

ResolveDesk is a React/Vite single-page application integrated with the Express API in `../backend`. It provides employee, support engineer, and administrator dashboards and ticket workflows. The backend enforces authorization; role-aware navigation and hidden controls are not security boundaries.

## Local development

Requirements: Node.js 24 and npm. From the repository root:

```powershell
Copy-Item frontend\.env.example frontend\.env.local
Set-Location frontend
npm install
npm run dev
```

`VITE_API_BASE_URL` defaults to `http://localhost:5000/api`. Set it in `frontend/.env.local` when the API uses another address. `VITE_` variables are bundled into browser code and must not contain credentials or secrets. Set backend `CORS_ORIGIN` to the exact frontend origin (Vite defaults to `http://localhost:5173`).

## Build and checks

```powershell
npm test
npm run lint
npm run build
npm audit
npm audit --omit=dev
```

The build output is `dist/`. Vite and Vitest configuration is in `vite.config.js`; frontend regression tests live in `src/tests/`.

## Vercel deployment

Configure the Vercel project with:

| Setting | Value |
| --- | --- |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `VITE_API_BASE_URL=https://<backend-host>/api` |

`vercel.json` rewrites client-side routes to `/index.html` for React Router. Vercel must continue serving existing built assets as static files. Set backend `CORS_ORIGIN` to the exact Vercel origin; use a non-secret URL only for `VITE_API_BASE_URL`.

Deployment acceptance requires direct navigation to a nested route such as `/tickets/<ticket-id>` followed by a browser refresh. Verify that the route loads the SPA, JS/CSS/favicon files are served as assets rather than HTML, and the ticket API request succeeds. Production deployment and direct-route refresh have not been verified.

## Demonstration and screenshot checklist

Use non-sensitive demo accounts and records. Never capture credentials, session tokens, real personal information, or environment configuration.

Suggested demonstration workflow:

1. Show the administrator dashboard and user-management navigation.
2. As an employee, create an IT support ticket and locate it in the employee list.
3. As administrator, assign it to an engineer. As that engineer, start work and resolve with notes.
4. As the employee, close and reopen it. Confirm the current assignment and resolution fields clear while previous comments and activity remain.
5. Create and edit a cloud incident; show search, combined filters, priority sorting, pagination, and role-specific dashboards.
6. Open a ticket detail URL directly and refresh it; verify SPA routing and static assets.

Capture screenshots only after independently performing each action:

- [ ] Login and registration at desktop and mobile widths.
- [ ] Employee, engineer, and administrator dashboards.
- [ ] Ticket creation and details with user display names, status, and priority.
- [ ] Assignment, resolution, close/reopen, comments, and retained activity.
- [ ] Search, combined filters, priority ordering, and pagination.
- [ ] Administrator user management and cloud incident details.
- [ ] Direct-route refresh and responsive layout.

No screenshots are included or claimed by this documentation.
