# CV Backend (.NET)

ASP.NET Core backend for the educational CV Manager starter application.

## Run Locally

Start PostgreSQL from the repository root:

```bash
docker compose up -d db
```

Then run the backend:

```bash
cd cv-backend/CvManager.Api
dotnet run
```

The project targets **.NET 10**.

The backend runs at:

```text
http://localhost:8080
```

Health check:

```text
GET http://localhost:8080/api/health
```

## API

Demo login:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "alice@example.com",
  "password": "user123"
}
```

The demo users still use `admin123` or `user123` for login, but those values are
stored as ASP.NET Core Identity password hashes after
`V3__hash_user_passwords.sql` runs. The migration converts the seeded demo rows;
unknown local plaintext users should be reset or manually updated.

Seeded demo accounts:

```text
admin@example.com / admin123
alice@example.com / user123
bob@example.com / user123
charlie@example.com / user123
dana@example.com / user123
erin@example.com / user123
frank@example.com / user123
```

The demo database includes 3-5 mock CVs per seeded user, respecting the default
`cv.maxPerUser = 5` application setting.

CV endpoints for authenticated users, scoped to the caller's own CVs:

```text
GET  /api/cvs
GET  /api/cvs/{id}
GET  /api/cvs/search?q=alice
POST /api/cvs
PUT  /api/cvs/{id}
PUT  /api/cvs/{id}/content
PUT  /api/cvs/{id}/sections/summary
PUT  /api/cvs/{id}/sections/education
PUT  /api/cvs/{id}/sections/work-experience
PUT  /api/cvs/{id}/sections/skills
PUT  /api/cvs/{id}/sections/languages
PUT  /api/cvs/{id}/sections/links
POST /api/cvs/{id}/archive
POST /api/cvs/{id}/restore
DELETE /api/cvs/{id}
```

Admin panel endpoints:

```text
GET /api/admin/settings
PUT /api/admin/settings/{key}
GET /api/users
PUT /api/users/{id}/roles
DELETE /api/users/{id}
```

AI placeholder endpoints:

```text
GET  /api/cvs/{cvId}/ai-actions/suggestions
POST /api/cvs/{cvId}/ai-actions/improve-section
POST /api/cvs/{cvId}/ai-actions/evaluate-fit
PATCH /api/cvs/{cvId}/ai-actions/suggestions/{suggestionId}
```

Default local database connection string (`appsettings.json`, overridable via the
`ConnectionStrings__Default` environment variable):

```text
Host=localhost;Port=5432;Database=cvmanager;Username=cvmanager;Password=cvmanager
```

## Project Layout

```text
CvManager.Api/
  Program.cs                application setup (DI, JSON, CORS, migrations)
  appsettings.json          configuration
  Data/
    AppDbContext.cs         EF Core mapping to the schema
    SqlMigrator.cs          runner for the embedded SQL scripts
    Migrations/V*.sql       schema + seed + password hash migration
  Auth/  Users/  Cvs/  Ai/  Admin/  Common/
                            feature areas (Controller / Service / Dto / Model / Mapper)
```
