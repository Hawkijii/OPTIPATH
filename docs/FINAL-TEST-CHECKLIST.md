# Final local test checklist

Use synthetic test data only. Test all of these on the Windows PC with SQL Server and .NET installed.

## Database

- [ ] Execute `database/00-create-database.sql` against the intended local SQL Server instance.
- [ ] `database/01-verify-database.sql` returns 24 app tables and 25 foreign keys, with no `FEEDBACK` table.
- [ ] `GOAL`, `DIET_STYLE`, `EXERCISE_TYPE`, and demo `FOOD` rows are present.
- [ ] Confirm there are no `ADMIN`, `ROLE`, or `GUEST` tables.

## Authentication

- [ ] Register with an unused email and valid profile data.
- [ ] Confirm `USER_ACCOUNT.password_hash` is a BCrypt hash and not the submitted password.
- [ ] Confirm account, profile, target, settings, streak, diet and initial weight rows exist.
- [ ] New account starts with `email_verified = 0` and receives a verification email.
- [ ] Correct email code marks the account verified; wrong, expired, replayed, and over-attempt codes are rejected.
- [ ] Resend verification respects the 60-second cooldown and invalidates earlier codes.
- [ ] Login is rejected before verification and works after verification.
- [ ] Login with correct password; test incorrect password.
- [ ] Logout; retry previous token and confirm it is rejected.
- [ ] Request reset code; verify it is not stored as raw 6 digits.
- [ ] Confirm the password-reset code is independent from the email-verification code.
- [ ] Test wrong code, expired code and successful reset.
- [ ] Log in with new password and confirm prior token is invalidated.

## Core food/meal CRUD

- [ ] Search `rice` in the local food catalogue.
- [ ] Add a meal manually; confirm it creates one `MEAL_LOG` and at least one `MEAL_ITEM`.
- [ ] Confirm snapshots match the logged values and meal totals equal the sum of items.
- [ ] Add a second manual meal; both `scan_id` values may be NULL (tests the filtered unique index).
- [ ] Update one item and refresh diary.
- [ ] Delete an item and confirm meal total updates; deleting the last item removes the empty meal.
- [ ] Confirm `DAILY_SUMMARY` is updated after create/update/delete.
- [ ] Confirm one meal scan can be linked to at most one meal.

## Scan

- [ ] Without AI food-analysis key, verify scan returns 501 and UI allows manual entry.
- [ ] With a valid key, upload a clear image under 8 MB.
- [ ] Confirm `MEAL_SCAN` and `SCAN_DETECTED_FOOD` rows are created.
- [ ] Confirm API does not create `MEAL_LOG` automatically.
- [ ] Edit a detected food/portion and confirm only user action saves the meal.
- [ ] Test unsupported MIME type, oversized file, quota error and blurred/no-food image.

## User workspace

- [ ] Profile edit updates profile and weight history.
- [ ] Nutrition target changes persist.
- [ ] Exercise row saves with an `EXERCISE_TYPE`.
- [ ] Steps/water/sleep update the single daily lifestyle row.
- [ ] Notifications show unread/read state.
- [ ] Preferences and reminder toggles persist.
- [ ] Progress loads weight, calorie adherence, macros and streak values.
- [ ] Data export downloads JSON.
- [ ] Account deletion rejects a wrong password and an incorrect typed phrase without signing the user out.
- [ ] On a disposable test account, valid password + `DELETE MY ACCOUNT` deletes the account and its personal rows; the old token is rejected and the browser returns to Login.
- [ ] After account deletion, shared `FOOD` and `EXERCISE_TYPE` catalogue entries remain; unreferenced `AI Estimate` food rows are cleaned up.

## Security and UI

- [ ] All protected API endpoints return 401 without a token.
- [ ] Create Account and Login show only email/password; no external sign-in, phone OTP, Guest or Admin options.
- [ ] Try Account A's token against Account B's record ID; no cross-account read/update/delete is allowed.
- [ ] Use Swagger UI with the Bearer token to test endpoints.
- [ ] Check the phone layout at 390 × 844 (mobile bottom navigation and phone card sizing).
- [ ] Check the tablet layout at 768 × 1024 (no horizontal scrolling or clipped cards).
- [ ] Check the desktop workspace at 1366 × 768 and 1920 × 1080 (sidebar, readable forms, balanced content width, no horizontal overflow).
- [ ] Check Chrome DevTools device emulation; a narrow emulated viewport should retain the phone-first layout.
- [ ] Check accessibility (labels, visible keyboard focus, contrast, keyboard navigation, and touch target sizes).
- [ ] Confirm errors/loading/empty states do not create duplicate transactions.


## Database backup and recovery

- [ ] Create a full timestamped backup using `database/backup/01-backup-database.sql`.
- [ ] Confirm the script completes `RESTORE VERIFYONLY WITH CHECKSUM`.
- [ ] Run `RESTORE FILELISTONLY` and confirm the logical data/log file names.
- [ ] Restore the backup into `OptiPathDb_RestoreTest` using `database/restore/01-restore-to-test-database.sql`.
- [ ] If the backup predates the feedback removal, run `database/08-remove-feedback-table-migration.sql` against `OptiPathDb_RestoreTest`.
- [ ] Run `database/restore/02-verify-restored-database.sql`; confirm DBCC CHECKDB reports no consistency errors and schema counts are 24 tables / 25 foreign keys.
- [ ] Confirm the working `OptiPathDb` was not modified and the backup file is outside the Git repository.
- [ ] Record the backup timestamp, server/instance, result, and restore-rehearsal date.
