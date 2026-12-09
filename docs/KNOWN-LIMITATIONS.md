# Current scope and known limitations

This list is intentional. It prevents a project reviewer or tester from mistaking a stored preference or a prototype interaction for a live external service.

## Implemented in the current source

- Email/password account registration, one-time email verification, sign-in, sign-out, and password reset.
- BCrypt password/code hashing and JWT-protected user endpoints.
- User profile, nutrition targets, meal entry/edit/delete, exercise add/edit/delete, activity and wellness logging, notifications, progress summaries, feedback, and personal JSON export.
- Optional AI food-image analysis. Detected foods and quantities must be reviewed before saving.
- SQL Server database creation, verification, and migration from the earlier OptiPath schema.
- Local user preference storage for appearance, units, reminders, and privacy choices.

## Requires local configuration or verification

- SQL Server must be installed and `OptiPathDb` created/migrated on each developer's machine.
- Resend is required for email delivery to a real inbox. Without it in Development, the one-time code is printed in the API terminal for local testing.
- The AI food-analysis key is required for image scans. Without it, use manual food entry. AI scan availability also depends on provider quota and network access.
- HTTPS development certificate trust and browser/API connectivity must be checked on each laptop.
- The SQL backup and separate-database restore rehearsal must be run and evidenced on the team's SQL Server before saying recovery was tested.

## Not implemented as automated services

- Exercise energy is a reference-based MET estimate for the listed activities and chosen effort levels; it is not a direct measurement. `Other` activities can be named and saved but do not receive a calorie estimate. AI activity matching and wearable integration are not included.
- Reminder toggles are saved as preferences, but there is no background scheduler delivering timed push, email, or SMS reminders.
- Account deletion is owner-initiated and permanently removes the account and associated personal rows from the active OptiPath database after current-password verification and typed confirmation. Existing database backups and external provider logs are outside the endpoint and follow their own retention policies.
- Food-name search uses the local SQL food catalogue. Barcode lookup checks saved local food records; it is not a live external barcode database.
- The app does not include an operator-facing backup/restore screen. SQL Server backup/restore is a developer/database-operator procedure documented under `docs/BACKUP-AND-RECOVERY-GUIDE.md`.
- The current backup procedure is full copy-only backup plus a separate-database restore test. It does not provide point-in-time recovery or automated backup retention.

## Scope for the project demonstration

Use a synthetic test account and demonstrate the implemented flows above. Explain the configuration requirements and known limitations when asked. Do not describe reminders as scheduled notifications, barcode search as externally connected, or backup/restore as tested until the team has executed the relevant procedures successfully. Account deletion applies to active OptiPath database records; do not claim that historical database backups or third-party provider logs are immediately erased.
