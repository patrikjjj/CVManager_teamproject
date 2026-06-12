# CV Manager Summer School

Educational starter application for a one-week CV manager improvement project.

## Scope Of This README

- Repository-level overview and local setup.
- High-level feature summary.
- Pointers to backend/frontend READMEs for implementation details.

## Features Overview

- Cookie-based authentication with role claims (`USER`, `ADMIN`).
- Structured CV editing with section-specific updates (summary, education, work experience, skills, languages, links).
- AI assistant for section improvements and role-fit evaluation with explicit accept/dismiss workflow.
- Runtime and admin-managed settings (`application.displayName`, `ai.enabled`, `cv.maxPerUser`).
- Admin user management with role updates and soft-delete.
- Paginated/sortable CV and user lists, CV search, archive/restore flows.

For the full API contract and backend data model, see [cv-backend/README.md](cv-backend/README.md).

## Repository Structure

```text
.
  cv-backend/       ASP.NET Core (.NET 10) backend
  cv-frontend/      React + TypeScript frontend
  docker-compose.yml
  .env.example
```

## Prerequisites

- .NET SDK 10 (LTS) for the ASP.NET Core backend
- Node.js 20 for the React frontend
- Docker and Docker Compose
- Git

## Local Setup

1. Create a local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Start PostgreSQL from the repository root:

   ```bash
   docker compose up -d db
   ```

3. Check that the database is running:

   ```bash
   docker compose ps
   ```

PostgreSQL will be available on `localhost:5432` with the default values from
`.env.example`:

```text
database: cvmanager
username: cvmanager
password: cvmanager
```

## Backend

Backend code lives in `cv-backend` (an ASP.NET Core Web API).

Backend stack:

- C# / .NET 10
- ASP.NET Core (controllers)
- PostgreSQL
- Entity Framework Core (Npgsql provider)
- Versioned SQL migrations applied on startup

Local command:

```bash
cd cv-backend/CvManager.Api
dotnet run
```

The backend runs at:

```text
http://localhost:8080
```

On first start it applies the embedded SQL migrations in `cv-backend/CvManager.Api/Data/Migrations`
and records them in a `schema_history` table. Current files:

- `V1__initial_schema.sql`
- `V2__seed_data.sql`
- `V3__add_cv_archive_flag.sql`
- `V3__add_roles.sql`
- `V3__hash_user_passwords.sql`
- `V4__drop_admin_column.sql`
- `V5__manage_application_settings.sql`
- `V5__structured_cv_content.sql`
- `V6__seed_mock_users_and_cvs.sql`
- `V7__repair_cv_content_columns.sql`
- `V7__soft_delete_users.sql`
- `V8__drop_legacy_cv_html_upload_column.sql`
- `V8__ai_token_usage.sql`
- `V8__enforce_admin_only_roles.sql`
- `V9__soft_delete_cvs.sql`

## Frontend

Frontend code lives in `cv-frontend`.

Frontend stack:

- React
- TypeScript
- Vite

Local commands:

```bash
cd cv-frontend
npm install
npm run dev
```

The frontend runs at:

```text
http://localhost:5173
```

The frontend calls the backend at `http://localhost:8080` by default. Override
that with `VITE_API_BASE_URL` if needed.

## Demo Users

```text
admin@example.com / admin123
alice@example.com / user123
bob@example.com / user123
charlie@example.com / user123
dana@example.com / user123
erin@example.com / user123
frank@example.com / user123
```

The seeded demo dataset contains 7 users total. Each user has 3-5 mock CVs with
structured editable content, matching the local `cv.maxPerUser = 5` setting.

Demo passwords are stored as password hashes in the database. Migration
`V3__hash_user_passwords.sql` renames the credential column to `password_hash`
and replaces the seeded plaintext demo values with ASP.NET Core Identity
password hashes while keeping the same login passwords shown above. Additional
mock users seeded by later migrations also use hashed demo passwords.

If a local database contains extra users with old plaintext password values,
those users are not migrated automatically. Reset the local database or update
those rows manually before using them.

## Authentication and Authorization

### Authentication

Login (`POST /api/auth/login`) verifies the submitted password against the stored
hash and, on success, issues an **HTTP-only session cookie**
(`cv-manager-session`). The cookie is the only place auth state lives — the
frontend keeps no token in `localStorage`/`sessionStorage`. `GET /api/auth/me`
rehydrates the session on page reload, and `POST /api/auth/logout` clears it.

### Roles

Roles are stored in the database (`role` and `user_role` tables) and are the
**single source of truth** for authorization. Two roles exist: `USER` and
`ADMIN`. On login the user's roles are read from the database and written into
the cookie as role claims; both endpoint authorization
(`[Authorize(Roles = "ADMIN")]`) and user-management rules read from those role
claims. Migration `V4__drop_admin_column.sql` completes the move away from the
legacy admin flag after `V3__add_roles.sql` seeds the role data.

### Ownership

CV APIs are scoped to the current session user. Ownership is enforced server-side
in `CvService`, so changing an ID in the URL (`/api/cvs/{id}`) cannot leak
another user's CV. AI actions reuse the same ownership gate.

### Soft Deletes

Application delete actions are soft deletes. Users and CVs are marked with a
`deleted_at` timestamp and hidden from normal reads instead of being removed from
the database. Deleting a user account also soft-deletes that user's CVs so the
records remain available for audit or recovery.

### Security tradeoffs

- **Session cookie, not a bearer token.** Keeping auth in an HTTP-only cookie
  means it is not reachable from JavaScript, which removes the XSS token-theft
  risk of `localStorage`. The tradeoff is that cookies are sent automatically by
  the browser, which introduces CSRF exposure.
- **CSRF mitigation = `SameSite=Lax`.** The session cookie is set with
  `SameSite=Lax`, so the browser withholds it from cross-site requests. That is
  the deliberate CSRF defense for this app, which is why there is no separate
  anti-forgery token. A stricter setup could use `SameSite=Strict` or explicit
  anti-forgery tokens.
- **`Secure` is request-relative.** The cookie uses `CookieSecurePolicy.SameAsRequest`
  so it is marked `Secure` over HTTPS (production) but still works over plain
  HTTP on `localhost` during development. A production deployment should be
  served over HTTPS; if the frontend and backend live on different domains, the
  cookie would need `SameSite=None; Secure` and the CORS origin updated.
- **Self-contained cookie / no server-side revocation.** Claims (including roles)
  are baked into the cookie for its lifetime (8h, sliding). Logout clears the
  client's cookie, but a role change in the database is not reflected until the
  next login, and there is no server-side session store to force-invalidate an
  individual session early.
- **No brute-force protection.** Login has no rate limiting or account lockout;
  this is acceptable for the educational starter but would need adding for real
  use.

## Key API Calls

See the backend README for the full endpoint list. A few useful starting points:

```text
GET  http://localhost:8080/api/health
POST http://localhost:8080/api/auth/login
DELETE http://localhost:8080/api/auth/profile
GET  http://localhost:8080/api/cvs
GET  http://localhost:8080/api/cvs/search?q=Alice
GET  http://localhost:8080/api/cvs/1
PUT  http://localhost:8080/api/cvs/1/content
PUT  http://localhost:8080/api/cvs/1/sections/summary
POST http://localhost:8080/api/cvs/1/archive
POST http://localhost:8080/api/cvs/1/restore
GET  http://localhost:8080/api/settings
GET  http://localhost:8080/api/admin/settings
GET  http://localhost:8080/api/admin/token-usage
POST http://localhost:8080/api/cvs/1/ai-actions/improve-section
```

## Reset Local Database

To delete local database data and recreate the PostgreSQL container:

```bash
docker compose down -v
docker compose up -d db
```

This removes all local database data. On the next backend start the migrations
run again from scratch.

## Project Notes

- Keep changes small and reviewable.
- Use versioned SQL migrations in `cv-backend/CvManager.Api/Data/Migrations` for
  backend database schema changes.
- Do not commit real secrets or local `.env` files.
- Keep the application runnable locally as it grows.

## Continuous Integration

Every pull request to `main` (and every push to `main`) is checked automatically
by GitHub Actions. The workflow is defined in
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) and runs two jobs:

- **Backend build & test** — builds the solution and runs the unit tests.
- **Frontend build, type-check & test** — installs dependencies, runs build
  (`tsc && vite build`), and runs frontend tests (`npm test`).

If a build or a test fails, the corresponding check turns red, which blocks the
pull request from being merged.

### Running checks locally

Run the same checks before opening a pull request. No database is needed.

Backend (.NET 10):

```bash
cd cv-backend
dotnet build CvManager.slnx
dotnet test CvManager.slnx
```

Frontend (Node 20):

```bash
cd cv-frontend
npm ci
npm run build
npm test
```

`npm run build` runs `tsc` (type-check) and then `vite build`, so a type error
fails the build just like it does in CI.


# Git Workflow And Collaboration Rules

## Branchid

- `main` must remain stable.
- For GitHub issue work, branch names must include the issue number and a short
  slug of the issue title:
  - `feature/<issue-number>-<issue-title-slug>`
  - `bugfix/<issue-number>-<issue-title-slug>`
- For tasks without an issue number, use:
  - `feature/<task-title-slug>`
  - `bugfix/<task-title-slug>`
- Do not use `#` in branch names.

## Commits

Commit messages must be in English and follow conventional style.

Näited:

* `feat: add login page`
* `fix: resolve validation bug`
* `docs: update README`

## Pull Requests

- All changes go to `main` through Pull Requests.
- PR title should match the related issue title when practical.
- Link the related issue in the PR description.
- Include behavior summary and verification notes.
- Call out migrations, data resets, or security-sensitive changes explicitly.

## Code Review

Review checks should focus on:

* code readability
* behavior correctness
* style/convention consistency
* potential bugs and risks

## Merge

* Use "Squash and Merge".
* Do not push directly to `main`.
* PR author is responsible for resolving conflicts.
