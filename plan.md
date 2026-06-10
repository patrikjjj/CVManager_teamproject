# Plan: Structured CV content

Replace HTML file upload with form-based structured CV editing.
Owner ID is derived automatically from the session — users never enter it.

---

## Content schema (JSONB)

Add a single `content` JSONB column to the `cv` table.  
All sections are optional so partial CVs are fine.

```json
{
  "personalDetails": { "fullName": "", "email": "", "phone": "", "location": "" },
  "summary": "",
  "education":       [{ "institution": "", "degree": "", "field": "", "startYear": 0, "endYear": 0 }],
  "workExperience":  [{ "employer": "", "title": "", "startDate": "", "endDate": "", "description": "" }],
  "skills":          [{ "name": "", "level": "" }],
  "languages":       [{ "name": "", "proficiency": "" }],
  "links":           [{ "label": "", "url": "" }]
}
```

Text fields are plain text only — no HTML. This removes the need for sanitization.

---

## Backend changes

### New migration — `V5__structured_cv_content.sql`
```sql
ALTER TABLE cv ADD COLUMN content JSONB NOT NULL DEFAULT '{}';
ALTER TABLE cv ALTER COLUMN uploaded_html_file_path DROP NOT NULL;  -- nullable going forward
```

### `Cvs/Model/Cv.cs`
- Add `public string Content { get; set; } = "{}";` (stored as raw JSON string, mapped via EF value conversion or `[Column(TypeName = "jsonb")]`).

### `Cvs/Dto/CvContent.cs` — new file
Small records matching the schema above:
`PersonalDetails`, `EducationEntry`, `WorkEntry`, `SkillEntry`, `LanguageEntry`, `LinkEntry`, and a top-level `CvContent` record that contains them.

### `Cvs/Dto/CvResponse.cs`
- Add `CvContent? Content` field.
- Remove `UploadedHtmlFilePath` from the response (clients no longer need it).

### `Cvs/Dto/CvCreateRequest.cs`
- Remove `OwnerUserId` — owner is always the session user (admin can optionally override via a separate query param if needed, handled in the service layer as today).
- Remove `UploadedHtmlFilePath`.
- Add optional `CvContent? Content`.

### `Cvs/Controller/CvController.cs`
- Remove `POST /api/cvs/upload` endpoint.
- Remove `GET /api/cvs/{id}/html` endpoint.
- Remove `POST /api/cvs/legacy-preview` endpoint.
- Add `PUT /api/cvs/{id}/content` — accepts `CvContent` body, replaces content on the CV.

### `Cvs/Service/CvService.cs`
- Remove `UploadHtmlCv`, `GetUploadedHtml`, `BuildLegacyPreview`, and all filesystem/path helpers.
- Update `CreateCv`: remove `OwnerUserId` from request handling (already uses `requesterUserId` for non-admins; keep that logic).
- Update `UpdateCv`: add `UpdateCvContent(id, CvContent content, ...)` method.
- Serialize/deserialize `CvContent` with `System.Text.Json`.

### `Cvs/Mapper/CvMapper.cs`
- Map `Content` JSON → `CvContent` in `ToResponse`.

---

## Frontend changes

### `features/cv/CvUploadPage.tsx` → replace with `CvEditPage.tsx`
- Remove the file input entirely.
- Form renders one collapsible section per CV section.
- Personal details: text inputs (fullName, email, phone, location).
- Summary: textarea (plain text).
- Education / Work / Skills / Languages / Links: dynamic list — "Add entry" button, "Remove" per row.
- On submit: `PUT /api/cvs/{id}/content` (for existing CV) or `POST /api/cvs` then redirect to edit.
- Owner is never shown or asked — it comes from the session.

### `features/cv/CvDetailPage.tsx`
- Remove `dangerouslySetInnerHTML` and the "Open raw HTML" button.
- Render each section from `cv.content` with plain JSX — headings, lists, text.
- Keep the archive/restore/delete actions.

### `features/cv/cvApi.ts`
- Add `updateCvContent(id, content)` → `PUT /api/cvs/{id}/content`.
- Remove `uploadCv`.
- Remove `ownerUserId` from `createCv` call.

### `features/cv/CvListPage.tsx` / `CvTable.tsx`
- Remove the `uploaded_html_file_path` column from the table display (it will no longer be in the response).

---

## What stays unchanged

- Auth, session cookie, `CurrentUserService`.
- Archive / restore / delete endpoints and their frontend buttons.
- Admin override: admins can still pass `ownerUserId` as a query param to `POST /api/cvs` if needed (service already supports this).
- Search endpoint — switch the file-path search term to search `title` only (file path is gone).
- CI pipeline, Docker setup, migrations V1–V4.

---

## Acceptance criteria

- [ ] User creates and edits a CV using forms — no file upload.
- [ ] Owner ID is never shown or entered; it is set from the session automatically.
- [ ] `content` JSONB column holds all structured data.
- [ ] `POST /api/cvs/upload`, `GET /api/cvs/{id}/html`, and `POST /api/cvs/legacy-preview` are removed.
- [ ] `dangerouslySetInnerHTML` is removed from `CvDetailPage`.
- [ ] CV detail page renders all sections cleanly.
- [ ] Existing CVs (with null content) show an empty/blank state without errors.
