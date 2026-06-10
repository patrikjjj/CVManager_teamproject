# CV Multiple Ownership Update Summary

## Ticket Summary

Implemented support for multiple CVs per user with a separate archive state and permanent delete behavior.
Regular users can request lists for their own CVs, while the admin-style list omits the owner filter to show everyone.

## Files Changed

- `cv-backend/CvManager.Api/Cvs/Controller/CvController.cs`
- `cv-backend/CvManager.Api/Cvs/Dto/CvResponse.cs`
- `cv-backend/CvManager.Api/Cvs/Mapper/CvMapper.cs`
- `cv-backend/CvManager.Api/Cvs/Model/Cv.cs`
- `cv-backend/CvManager.Api/Cvs/Service/CvService.cs`
- `cv-backend/CvManager.Api/Data/AppDbContext.cs`
- `cv-backend/CvManager.Api/Data/Migrations/V3__add_cv_archive_flag.sql`
- `cv-frontend/src/features/cv/CvDetailPage.tsx`
- `cv-frontend/src/features/cv/CvListPage.tsx`
- `cv-frontend/src/features/cv/CvUploadPage.tsx`
- `cv-frontend/src/features/cv/components/CvTable.tsx`
- `cv-frontend/src/features/cv/cvApi.ts`

## Backend Changes

- Added `is_archived BOOLEAN NOT NULL DEFAULT FALSE` to the `cv` table.
- Added `IsArchived` to the `Cv` entity and mapped it in EF Core.
- Added `isArchived` to CV API responses.
- Updated CV list/search to support `ownerUserId` and `archived` query filters.
- Added `POST /api/cvs/{id}/archive`.
- Added `POST /api/cvs/{id}/restore`.
- Added `DELETE /api/cvs/{id}` for hard delete.
- Hard delete removes related AI suggestions before deleting the CV row because `ai_suggestion.cv_id` references `cv.id`.

## Frontend Changes

- Removed the hardcoded upload owner id `2`.
- Upload now sends the logged-in user's `userId`.
- Added Active/Archive toggle on the CV list page.
- Regular users pass their own owner id when listing CVs.
- Admin users omit owner id so the list shows everyone.
- Added archive, restore, and delete actions to the CV detail page.
- Added CV API helpers for list filters, archive, restore, and delete.
- Added a status column to the CV table.

## Verification Performed

- `dotnet build` failed because the normal backend output files were locked by a running `CvManager.Api` process.
- `dotnet build -o .\build-check` succeeded with one SDK warning about using `--output` while building a solution.
- `npm exec tsc -- --noEmit` succeeded.
- `npm run build` succeeded after running outside the sandbox so Vite/esbuild could spawn its native helper.

## Notes And Assumptions

- Archive is a reversible `is_archived` flag.
- Delete is permanent.
- `ArchivedByUserId` was intentionally not added.
- No new auth or role-check infrastructure was added.
- Admin behavior is driven by the existing frontend `currentUser.admin` flag.
