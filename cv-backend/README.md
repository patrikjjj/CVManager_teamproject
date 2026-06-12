# CV Backend (.NET)

ASP.NET Core backend for the educational CV Manager application.

## Scope Of This README

- Backend runtime and local setup.
- API surface documented from current controllers.
- Data and migrations overview.
- AI behavior and configuration details.

## Major Features

- Auth uses HTTP-only cookies and role claims for `USER` and `ADMIN` access.
- CV editing is structured: list, search, create, update, archive, restore, and soft-delete.
- AI actions create suggestions first and only write back when a user accepts them.
- Admin settings control runtime behavior such as `application.displayName`, `ai.enabled`, and `cv.maxPerUser`.
- Admin user management includes role updates, token-usage reporting, and soft-delete.

## Run Locally

Start PostgreSQL from the repository root:

```bash
docker compose up -d db
```

Run the backend:

```bash
cd cv-backend/CvManager.Api
dotnet run
```

Optional local AI configuration:

1. Copy `.env.example` to `.env` in the repository root.
2. Set `Ai__ApiKey` in `.env` to use the OpenAI-compatible provider.

When `Ai__ApiKey` is not set, the backend uses the built-in mock AI provider.

The project targets .NET 10 and serves on `http://localhost:8080`.

Health check:

```text
GET /api/health
```

## API

### Authentication (`/api/auth`)

- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`
- `PUT /api/auth/profile`
- `DELETE /api/auth/profile`
- `POST /api/auth/logout`

Authentication uses an HTTP-only cookie (`cv-manager-session`).

### Runtime Settings (`/api/settings`)

- `GET /api/settings` (anonymous)

Returns:

- `applicationDisplayName`
- `aiEnabled`
- `maxCvsPerUser`

### CVs (`/api/cvs`)

- `GET /api/cvs`
- `GET /api/cvs/search`
- `GET /api/cvs/{id}`
- `POST /api/cvs`
- `PUT /api/cvs/{id}`
- `PUT /api/cvs/{id}/content`
- `PUT /api/cvs/{id}/sections/summary`
- `PUT /api/cvs/{id}/sections/education`
- `PUT /api/cvs/{id}/sections/work-experience`
- `PUT /api/cvs/{id}/sections/skills`
- `PUT /api/cvs/{id}/sections/languages`
- `PUT /api/cvs/{id}/sections/links`
- `POST /api/cvs/{id}/archive`
- `POST /api/cvs/{id}/restore`
- `DELETE /api/cvs/{id}`

Notes:

- CV list/search supports pagination and sorting query params: `page`, `size`,
  `sortBy`, `sortDirection`.
- CV list/search also supports `archived`.
- `GET /api/cvs/search` uses `q` for term search (title/owner email/owner display name).
- CV access is ownership-scoped to the current user.

### AI Actions (`/api/cvs/{cvId}/ai-actions`)

- `GET /api/cvs/{cvId}/ai-actions/suggestions`
- `POST /api/cvs/{cvId}/ai-actions/improve-section`
- `POST /api/cvs/{cvId}/ai-actions/evaluate-fit`
- `PATCH /api/cvs/{cvId}/ai-actions/suggestions/{suggestionId}`

How it works:

- AI actions create suggestions with status `PENDING`.
- Suggestions are only written back to CV content when the user explicitly marks
  a suggestion as `ACCEPTED`.
- Marking as `DISMISSED` keeps content unchanged.
- AI actions are blocked when admin setting `ai.enabled` is `false`.

### Admin (`/api/admin/settings`, `/api/users`)

Requires admin role.

Settings endpoints:

- `GET /api/admin/settings`
- `PUT /api/admin/settings/{key}`
- `GET /api/admin/token-usage`

Supported setting keys:

- `application.displayName`
- `ai.enabled`
- `cv.maxPerUser`

Token usage endpoint notes:

- Supports optional query filters: `userId`, `userSearch`, `actionType`,
  `model`, `status`, `from`, `to`.
- Supports pagination query params: `page`, `size`.
- Returns aggregate totals and recent matching AI usage records.

User management endpoints:

- `GET /api/users`
- `PUT /api/users/{id}/roles`
- `DELETE /api/users/{id}`

`DELETE /api/users/{id}` is a soft-delete (`deleted_at` set), and admins cannot
self-delete.

## AI Provider Configuration

AI options are configured in the `Ai` configuration section (`appsettings` or
environment variables):

- `Ai__ApiKey`
- `Ai__BaseUrl` (default `https://api.openai.com/v1/`)
- `Ai__Model` (default `gpt-4o-mini`)

Provider behavior:

- When `Ai__ApiKey` is present, the backend uses the OpenAI-compatible
  `chat/completions` provider.
- When `Ai__ApiKey` is empty, the backend uses the built-in mock provider.

## Data And Migrations

Default local connection string:

```text
Host=localhost;Port=5432;Database=cvmanager;Username=cvmanager;Password=cvmanager
```

Migrations are SQL files embedded from `Data/Migrations` and applied on startup.

Current migration files:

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

The filenames are the migration identity recorded in `schema_history`; several
version numbers intentionally have multiple files.

## Project Layout

```text
CvManager.Api/
  Program.cs                application setup (DI, JSON, CORS, auth, migrations)
  appsettings.json          local defaults
  Data/
    AppDbContext.cs         EF Core model
    SqlMigrator.cs          SQL migration runner
    Migrations/V*.sql       versioned schema/seed migrations
  Auth/                     auth endpoints and service
  Cvs/                      CV CRUD, structured content, archive/search/pagination
  Ai/                       AI action API and provider integration
  Admin/                    runtime and admin settings API
  Users/                    admin user management API
  Common/                   shared validation, exceptions, security, pagination
```
