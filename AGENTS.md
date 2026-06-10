# Agent Working Agreement

This file defines the conventions for humans and coding agents working in this repository.
Keep changes small, reviewable, and aligned with the existing backend/frontend structure.

## Branch Naming

- Branch names must include the related GitHub issue number and ticket name when the work comes from a GitHub issue.
- Do not include the literal `#` character in branch names.
- Match the README branch prefixes:
  - use `feature/` for new functionality,
  - use `bugfix/` for bug fixes.
- Convert the GitHub issue title to a short lowercase slug:
  - lowercase all words,
  - replace spaces and punctuation with hyphens,
  - remove repeated hyphens,
  - keep it concise while preserving the ticket meaning.
- Use this default pattern for GitHub issue work:

```text
feature/<issue-number>-<github-issue-title-slug>
bugfix/<issue-number>-<github-issue-title-slug>
```

- If there is no GitHub issue number, use the task title slug:

```text
feature/<task-title-slug>
bugfix/<task-title-slug>
```

- Example:

```text
bugfix/1-user-passwords-are-not-handled-securely
feature/update-agent-working-agreement
```

## Commit Messages

- Commit messages must be written in English and describe the change clearly.
- Match the README's conventional-style examples:

```text
feat: add login page
fix: resolve validation bug
docs: update README
```

- Scopes are allowed when they make the affected area clearer:

```text
fix(auth): hash stored user passwords
test(auth): cover password verification
docs(auth): document demo user password migration
```

- Keep each commit focused on one logical change.
- Do not mix unrelated formatting, refactors, or cleanup into feature/fix commits.

## Pull Requests

- PR titles should match the GitHub issue title when possible.
- Link the GitHub issue in the PR description.
- Include a short summary of behavior changes and verification performed.
- Call out migrations, data resets, demo credential changes, or security-sensitive behavior explicitly.

## Backend Conventions

- Backend code lives under `cv-backend/CvManager.Api`.
- Preserve the existing feature-folder structure such as `Auth/`, `Users/`, `Cvs/`, `Ai/`, `Admin/`, and `Common/`.
- Controllers should return DTOs, not EF entities.
- Keep service logic in feature services rather than controllers.
- Prefer existing exception and validation patterns before introducing new ones.

## Database Migrations

- Use versioned SQL migrations under:

```text
cv-backend/CvManager.Api/Data/Migrations
```

- Add a new `V<number>__description.sql` file for schema or seed changes.
- Do not edit already-applied migrations unless the team explicitly agrees this is a local reset-only change.
- Preserve demo-user usability unless the migration or reset behavior is documented.

## Security Conventions

- Never store plaintext passwords.
- Never return passwords or password hashes from API responses.
- Prefer explicit response DTOs for all public API responses.
- Use a suitable password hashing mechanism for credentials.
- Avoid custom cryptography.
- Do not commit real secrets, local `.env` files, production credentials, tokens, or API keys.
- Treat authentication, authorization, file upload, HTML rendering, and SQL query changes as security-sensitive.

## Frontend Conventions

- Frontend code lives under `cv-frontend`.
- Keep API request/response types in the relevant feature API module.
- Do not store or display password hashes in frontend state, local storage, logs, or responses.
- Preserve existing route and component patterns unless the task calls for a broader UI change.

## Testing And Verification

- Backend unit tests live in `cv-backend/CvManager.Api.Tests` (xUnit) and run with
  `dotnet test CvManager.slnx`. CI runs the backend and frontend builds/tests on
  every pull request (see `.github/workflows/ci.yml` and the README "Continuous
  Integration" section).
- Every new functionality change should include focused automated tests in the same PR when a suitable test harness exists.
- When adding behavior without automated tests, document the reason and include manual verification notes in the PR.
- Add focused automated tests when the project has a suitable test harness.
- If no test harness exists for the changed area, include manual verification notes in the PR.
- Auth changes should verify:
  - login succeeds with the expected password,
  - login fails with the wrong password,
  - stored credentials are not plaintext,
  - password hashes are not exposed in API responses.
- Migration changes should verify both a fresh database and an already-migrated local database when practical.

## Working Tree Hygiene

- Check the current diff before editing.
- Do not revert changes you did not make unless explicitly asked.
- Avoid broad rewrites unless required by the ticket.
- Keep generated files, lockfiles, and formatting changes limited to what the task needs.
