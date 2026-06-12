# CV Frontend

React + TypeScript frontend for the educational CV Manager application.

## Scope Of This README

- Frontend local setup and scripts.
- Route map and feature structure.
- Frontend test commands (Vitest).
- Frontend-only contributor guidance (API contracts are documented in backend README).

## Run Locally

Start backend first, then run:

```bash
npm install
npm run dev
```

App URL: `http://localhost:5173`

Default API base URL: `http://localhost:8080`

Override with `VITE_API_BASE_URL`.

## Scripts

- `npm run dev` - start Vite dev server.
- `npm run build` - type-check (`tsc`) and build.
- `npm run preview` - preview production build.
- `npm run test` - run unit/integration tests once (Vitest).
- `npm run test:watch` - run tests in watch mode.
- `npm run test:coverage` - run tests with coverage (CVM-017).

## Test Setup

- Install dependencies once with `npm install` (or `npm ci` in CI-like runs).
- Tests run in Vitest with `jsdom` and Testing Library utilities from `tests/setup.ts`.
- Coverage is collected via the V8 provider (`@vitest/coverage-v8`) through
  `npm run test:coverage`.

## Route Overview

Public routes:

- `/login`
- `/register`

Authenticated routes:

- `/` - CV list page.
- `/upload` - create CV with the structured editor shell.
- `/cvs/:id` - CV detail page.
- `/cvs/:id/edit` - CV edit page.
- `/profile` - profile settings.

Admin-only routes:

- `/admin` (redirects to `/admin/users`)
- `/admin/users`
- `/admin/token-usage`
- `/admin/settings`

## Project Structure

```text
src/
	app/
		App.tsx                 app shell
		routes.tsx              router definitions
		apiClient.ts            shared fetch wrapper
		settingsApi.ts          runtime settings client (/api/settings)
	components/               reusable UI components
	features/
		auth/                   login/register/session/profile UI
		cv/                     CV list/detail/edit, archive/restore/delete
		ai/                     AI suggestion/evaluation UI and API client
		admin/                  users and app settings admin pages
	lib/                      shared helpers and validation utilities
tests/
	app/                      app-level tests
	features/                 feature-focused tests
	lib/                      utility tests
```

## Feature Notes

- CV editing is structured (no HTML upload flow).
- AI suggestions are draft-first: users review and explicitly apply changes.
- AI controls react to runtime setting `aiEnabled` from `/api/settings`.
- Admin settings page updates `application.displayName`, `ai.enabled`, and
	`cv.maxPerUser` via `/api/admin/settings`.
