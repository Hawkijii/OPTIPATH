# OptiPath ERD — 24 tables / 25 foreign keys

The ERD represents the User-only nutrition-tracking process. The initial group draft contained 24 application tables; a separate `EMAIL_VERIFICATION_CODE` table was added for registration confirmation, and the obsolete `FEEDBACK` table was later removed. The current SQL Server schema contains **24 application tables and 25 foreign keys**. The editable source is `docs/optipath-erd.dot`, and the updated SVG preview is `docs/optipath-erd.svg`. The PNG export has not been regenerated.

## Crow's Foot relationship summary

| Parent | Child | Cardinality | Meaning |
|---|---|---|---|
| USER_ACCOUNT | USER_PROFILE | 1 : 0..1 | One account has an optional single profile; a profile belongs to exactly one account. |
| GOAL | USER_PROFILE | 1 : 0..* | A goal can be selected by many profiles; each profile selects one goal. |
| USER_PROFILE | USER_DIET_PREFERENCE | 1 : 0..* | A profile can have several diet preferences. |
| DIET_STYLE | USER_DIET_PREFERENCE | 1 : 0..* | A diet style can be selected by many profiles through the junction table. |
| USER_ACCOUNT | NUTRITION_TARGET | 1 : 0..1 | One current set of daily calorie/macro targets per account. |
| USER_ACCOUNT | USER_SETTINGS | 1 : 0..1 | One preference/settings row per account. |
| USER_ACCOUNT | REMINDER | 1 : 0..* | An account may configure several reminders. |
| USER_ACCOUNT | NOTIFICATION | 1 : 0..* | An account may receive several in-app notifications. |
| USER_ACCOUNT | EMAIL_VERIFICATION_CODE | 1 : 0..* | An account may receive multiple verification codes over time; old codes are invalidated when a new one is issued. |
| USER_ACCOUNT | PASSWORD_RESET_CODE | 1 : 0..* | An account may request several password-reset codes over time. |
| USER_ACCOUNT | DATA_REQUEST | 1 : 0..* | Legacy data-request rows from the earlier request-only flow; rows are removed with their account. |
| USER_ACCOUNT | MEAL_SCAN | 1 : 0..* | An account may run several meal scans. |
| USER_ACCOUNT | MEAL_LOG | 1 : 0..* | An account may log several meals. |
| MEAL_SCAN | MEAL_LOG | 1 : 0..1 | A confirmed meal may originate from one scan; manual meals have no scan. |
| MEAL_LOG | MEAL_ITEM | 1 : 1..* | A saved meal has one or more food items. |
| FOOD | MEAL_ITEM | 1 : 0..* | A catalogue food can appear in many meal items. |
| MEAL_SCAN | SCAN_DETECTED_FOOD | 1 : 0..* | A scan may detect one or more food candidates. |
| FOOD | SCAN_DETECTED_FOOD | 1 : 0..* | A food catalogue record can be a scan candidate in many scans. |
| USER_ACCOUNT | EXERCISE_LOG | 1 : 0..* | An account may save several exercise sessions. |
| EXERCISE_TYPE | EXERCISE_LOG | 1 : 0..* | One exercise type may be used in many logs. |
| USER_ACCOUNT | DAILY_LIFESTYLE_LOG | 1 : 0..* | One row per account/date for daily lifestyle metrics. |
| USER_ACCOUNT | WEIGHT_LOG | 1 : 0..* | An account may record weight on multiple dates. |
| USER_ACCOUNT | DAILY_SUMMARY | 1 : 0..* | One summary row per account/date. |
| USER_ACCOUNT | PROGRESS_SUMMARY | 1 : 0..* | An account may have summaries for multiple periods. |
| USER_ACCOUNT | USER_STREAK | 1 : 0..1 | One current streak state per account. |

`USER_DIET_PREFERENCE` resolves the many-to-many relationship between `USER_PROFILE` and `DIET_STYLE`.

## Flow checks

1. Registration creates `USER_ACCOUNT` with `email_verified = 0`, an initial hashed verification code in `EMAIL_VERIFICATION_CODE`, `USER_PROFILE`, `NUTRITION_TARGET`, `USER_SETTINGS`, `USER_STREAK`, and initial `WEIGHT_LOG`.
2. The user verifies the email code. The code row is marked used and `USER_ACCOUNT.email_verified` becomes `1`; the code itself is never stored in plain text.
3. Only a verified, active account can receive a login JWT.
4. Goal references `GOAL`; selected diet styles are stored in `USER_DIET_PREFERENCE`.
5. Password recovery uses its own `PASSWORD_RESET_CODE` rows and short-lived reset token; it does not reuse email-verification codes.
6. Scan creates `MEAL_SCAN` and `SCAN_DETECTED_FOOD`. These are only candidates until the user confirms.
7. Confirmation creates `MEAL_LOG` and one or more `MEAL_ITEM`, optionally linking the scan. Manual entry creates a meal with `scan_id = NULL`.
8. Meal items preserve name/portion/nutrient snapshots. Current catalogue values can be updated without rewriting old diary history.
9. Saved meals refresh `DAILY_SUMMARY`; a qualifying meal-log day updates `USER_STREAK`.
10. Exercise, activity, wellness and weight history are stored separately from meal calorie totals.

## SQL Server-specific notes

- The unique index on `MEAL_LOG.scan_id` is filtered to non-NULL values. SQL Server unique constraints treat NULL differently from MySQL; a regular unique constraint would allow only one NULL scan ID.
- `MEAL_LOG.scan_id` uses `NO ACTION` to avoid SQL Server cascade-path problems. Owner-initiated account deletion therefore removes that user’s `MEAL_LOG` rows first (cascading to `MEAL_ITEM`), then `MEAL_SCAN` rows (cascading to `SCAN_DETECTED_FOOD`), and finally `USER_ACCOUNT` in one transaction. Other user-owned rows cascade from `USER_ACCOUNT`; shared catalogue rows are not deleted unless an AI-estimate row has become unreferenced.
- The API does not create database tables at startup. Apply the supplied SQL script first; it is the schema source of truth.
- Existing installations must apply `database/03-email-verification-migration.sql` once. The migration adds the verification table and marks accounts that existed before this feature as verified; it does not drop or truncate existing data.
- Existing installations must also apply `database/08-remove-feedback-table-migration.sql`; it drops the retired table and permanently deletes its rows.
