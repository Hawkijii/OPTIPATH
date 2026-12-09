# OptiPath account deletion — implementation and test notes

## User flow

1. Open **Profile → Privacy & data**.
2. Choose **Delete my account**.
3. Read the permanent-deletion warning.
4. Enter the account's current password.
5. Type `DELETE MY ACCOUNT` and choose **Delete permanently**.
6. On success, the API removes the account and the browser clears its session and account-scoped state, then returns to Login.

The action is only available to an authenticated account owner. The request does not accept a user ID; ownership is read from the validated JWT. The endpoint verifies the current password again and validates the confirmation phrase on the server. It is rate-limited using the existing `SensitiveAuth` policy.

## Database deletion order

The deletion runs in one SQL transaction. The current schema intentionally configures `MEAL_LOG.scan_id` as `NO ACTION` to avoid SQL Server multiple-cascade-path issues. Therefore the API:

1. Deletes the account's `MEAL_LOG` rows; SQL Server cascades those rows to `MEAL_ITEM`.
2. Deletes the account's `MEAL_SCAN` rows; SQL Server cascades those rows to `SCAN_DETECTED_FOOD`.
3. Collects the food IDs referenced by this account's own meal and scan rows, then removes only those `AI Estimate` or `User entry` rows that become unreferenced after deletion. Food rows referenced by another account are retained; seeded/shared `Manual`, `Demo`, and `PhilFCT` catalogue rows are never deleted by account deletion.
4. Deletes `USER_ACCOUNT`; existing account foreign keys cascade to profile, diet preferences, nutrition targets, settings, reminders, notifications, reset/verification codes, feedback, exercise, wellness, weight, summaries, streak and legacy `DATA_REQUEST` rows.

No new table or SQL migration is required when the database matches the supplied `database/00-create-database.sql` relationships. Do not use the feature against a real account until it has passed on a disposable account and a restorable database backup.

## Safe integration test

Use a newly created throwaway account, not a teammate's normal account.

- Enter a wrong password with the correct phrase. Expected: HTTP 403, an inline error, and the same session remains signed in.
- Enter the correct password but an incorrect phrase through the API or UI test. Expected: validation failure; no rows are deleted.
- Enter the correct password and `DELETE MY ACCOUNT`. Expected: success, session tokens cleared, Login shown.
- Before deleting, record the test user's `user_id`. Afterwards verify that `USER_ACCOUNT`, `USER_PROFILE`, `MEAL_LOG`, `MEAL_SCAN`, `EXERCISE_LOG`, `DAILY_LIFESTYLE_LOG`, `WEIGHT_LOG`, `DAILY_SUMMARY`, `PROGRESS_SUMMARY`, `NOTIFICATION`, `USER_SETTINGS`, and related user-owned rows no longer exist for that ID.
- Verify that shared `GOAL`, `DIET_STYLE`, `EXERCISE_TYPE`, `PhilFCT`, and seeded `Manual`/`Demo` food catalogue rows remain. A `User entry` or `AI Estimate` food row still referenced by another account must also remain. Unrelated orphan catalogue rows not used by the deleted account must remain untouched.
- Try the old JWT against a protected endpoint. Expected: HTTP 401 because the account no longer exists.

## Deletion boundary

The endpoint removes account data from the active OptiPath database. It cannot immediately rewrite historical SQL backups, server logs, or records held by external email/AI service providers; those are subject to their own retention controls. Raw scan images in this build are processed in memory and are not persisted as image files by the scanner endpoint.

## Export preference

When **Include metrics in data export** is off, the JSON export omits profile `heightCm`, `weightKg`, `bmi`, `tdeeKcal`, and `activityLevel`, and omits weight history, daily lifestyle, exercise logs, and progress summaries. When enabled, those fields and histories are included.
