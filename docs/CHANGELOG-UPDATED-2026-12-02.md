# OptiPath updated handoff — 2 December 2026

## Authentication and email

- Standardized the app on email/password accounts through the existing ASP.NET Core API.
- Removed the unused browser-auth SDK, `src/firebase.js`, Google sign-in, and phone/SMS sign-in from the source package.
- Added six-digit email verification after registration/onboarding. Codes are hashed in SQL Server, expire after 10 minutes, permit up to five attempts, and are subject to a 60-second resend cooldown.
- Login is blocked until the email address is verified. Accounts that existed before this feature are preserved as verified by the one-time migration.
- Kept password recovery as a separate email-code flow with a short-lived single-use reset token. Passwords remain BCrypt-hashed and password reset invalidates issued sessions.
- Added clearer delivery-state feedback for registration when the email sender is configured, unavailable, or using the Development terminal fallback.

## Database / ERD

- Added `EMAIL_VERIFICATION_CODE` with a foreign key to `USER_ACCOUNT`.
- Schema changes from 24 tables / 25 foreign keys to **25 tables / 26 foreign keys**.
- Added `database/03-email-verification-migration.sql` for an existing database. It does not drop or truncate account, profile, meal, or progress data.
- Added SQL check constraints for password-reset attempt and expiry values.
- Updated ERD, data dictionary, verification query, and business-process diagram.

## User interface and flow

- Kept the single email/password account flow; removed duplicate external sign-in actions.
- Added verification-code, verified-success, Forgot Password, reset-code, and reset-password states with loading, validation, retry, and cooldown feedback.
- Added a desktop sidebar at wider viewports while preserving mobile bottom navigation and tablet layouts.
- Reviewed the supplied Figma text exports and documented known gaps in `FIGMA-FLOW-REVIEW.md`.
- User-facing food-image analysis copy uses OptiPath AI wording and clearly labels results as estimates requiring review.

## Team handoff

- Added a CMD-first teammate setup guide for private GitHub clone, local SQL Server, .NET User Secrets, email delivery and optional food-image analysis.
- No API keys, JWT keys, `.env.local`, build outputs, or machine-local credentials are included in this package.

## Important schema instruction

- Fresh teammate database: run `00-create-database.sql`, then `01-verify-database.sql`.
- Existing earlier 24-table database: run `03-email-verification-migration.sql` once, then `01-verify-database.sql`.
- Do not drop or recreate the existing team database merely to apply this update.


## Follow-up handoff and desktop polish

- Preserved the registration email into the verification screen and added an explicit destination-email label to avoid submitting an empty email address.
- Improved email provider failure diagnostics; registration/resend now avoid presenting a failed provider send as successful. Development-only verification and password-reset fallback codes are also logged if the configured email provider rejects or times out, while Production never logs the code.
- Connected the saved `Show email on Profile` preference to the profile summary.
- Made profile edits a local draft until Save succeeds, so Cancel no longer leaves unsaved values in the main profile state.
- Export now saves the currently selected metrics preference before downloading and uses a safer temporary download link.
- Privacy & data now offers owner-confirmed account deletion with current-password re-authentication and a typed confirmation phrase. The backend deletes account-owned records in a transaction and removes unreferenced AI-estimate catalogue rows. The export-metrics preference now also excludes profile measurements when disabled.
- Added a desktop-only workspace layer with a wider sidebar, stronger typography, wider cards/forms, and page-specific grids. The original under-600px phone layout remains governed by the existing mobile styles.
- Removed a production service-worker registration that pointed to a file not present in the package. Kept Vite on strict port 5173 to match the API CORS allowlist.
- Added a SQL Server copy-only backup script, separate-database restore rehearsal, integrity/schema verification, GitHub push guide, and a truthful known-limitations page.
