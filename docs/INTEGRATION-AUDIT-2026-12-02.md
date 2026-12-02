# Integration audit — 2 December 2026

## Reviewed source changes carried in this package

- Frontend/API contract mismatches in session expiry, progress, feedback, password reset, and privacy export calls were corrected in the reviewed merge.
- The scanner API client forwards the explicit AI-consent value from the user interface instead of silently assuming consent.
- Food-image analysis is configured through backend User Secrets; user-facing descriptions refer to OptiPath AI and explain that results are estimates requiring review.
- AI-detected foods are tagged as estimates and excluded from the reusable manual food catalogue.
- The onboarding full-name field no longer incorrectly requires two separate words.
- SQL Server EF Core build fixes are included; the JWT package version is aligned with the installed bearer dependency.
- External sign-in and phone OTP buttons/configuration were removed from the current scope.
- Email registration verification was added as a separate flow from password reset.
- The database now has a separate `EMAIL_VERIFICATION_CODE` table; its migration preserves existing account and meal data and marks pre-existing accounts as verified.
- Responsive navigation includes a desktop sidebar and mobile bottom navigation.
- The registration email is retained into the email-verification view; profile email visibility is connected to the saved preference.
- Profile editing uses a local draft, and the Cancel action discards unsaved changes.
- Data export persists the current metrics-inclusion preference before requesting the JSON file.
- Desktop-only layout styles refine the workspace, settings, profile edit, activity, diary and progress views. The phone layout below 600px remains on its original mobile rules.
- The Vite app uses a strict 5173 port to match the API CORS allowlist. A stale service-worker registration was removed because no matching service-worker file ships in this project.
- SQL full-backup and separate-database restore-rehearsal scripts and operational guides are included; they have not been executed on the group's SQL Server yet.

## Checks available in the preparation environment

- The package includes `npm test` JavaScript unit tests and static validation notes.
- Source-level consistency checks cover the schema count, import paths, and user-facing copy.

## Checks that still require the target Windows laptop

- `npm install`, `npm run build`, and `npm test` with that laptop's Node.js/npm environment. The preparation environment could not fetch the npm registry (`EAI_AGAIN`), so no dependency install or Vite production build was completed here.
- `dotnet restore` and `dotnet build` with the .NET 10 SDK installed.
- SQL Server execution of the fresh schema or migration, followed by `/api/health`.
- A real registration → email verification → login sequence using a verified sender domain.
- A real password-reset email and completed reset.
- Meal diary CRUD, camera capture, responsive checks at phone/tablet/desktop sizes, and an AI food-analysis request with a separately configured key/quota.

Do not describe this package as end-to-end tested until those Windows/SQL Server/email checks pass. Food recognition and portion/nutrition estimates are approximate and must be reviewed by the user.
