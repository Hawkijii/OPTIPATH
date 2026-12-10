# SQL Server setup

## Target

- Microsoft SQL Server 2019 Developer Edition or SQL Server Express (local development).
- Database name: `OptiPathDb`.
- Authentication: Windows Authentication for local development.
- EF Core SQL Server provider: `10.0.15` in the supplied API project.

## Fresh database

Run `database/00-create-database.sql` from the VS Code MSSQL extension or SQL Server Management Studio. It creates the `OptiPathDb` database if missing, creates **24 user-focused tables**, adds **25 foreign keys** and check constraints, and inserts lookup/sample foods only when the lookup tables are empty. To add the curated food catalogue, optionally run `database/01-food-catalogue-seed.sql`; it does not delete existing foods.

The script intentionally does not drop or overwrite an existing database. If the same table already exists from an earlier draft with a different structure, stop and inspect it first; this script will not automatically migrate an older schema.

## Existing OptiPath database

If you already created the earlier pre-email-verification database, execute `database/03-email-verification-migration.sql` once. It:

- Adds `EMAIL_VERIFICATION_CODE` and its foreign key if missing.
- Marks accounts that existed before email verification as verified, preventing current test users from being locked out.
- Leaves all existing account, meal, profile, and progress rows intact.
- Does not drop, truncate, or recreate the database.

New accounts created after the migration will have `email_verified = 0` until they verify their email.

For an existing database that has the obsolete `FEEDBACK` table, run `database/08-remove-feedback-table-migration.sql` after taking a backup. It permanently deletes that table and its rows; it is safe to rerun.

For an existing database with the current application tables, run `database/04-meal-schema-migration.sql`, `database/06-application-schema-migration.sql`, and `database/08-remove-feedback-table-migration.sql`. The first two add missing columns required by the current API, validate existing definitions, and preserve existing rows. The last removes the retired feedback table and its data.

Before deploying the notification updates to an existing database, run `database/05-notification-events-migration.sql`. It adds nullable `NOTIFICATION.event_key`, a filtered per-user unique index, and water reminder support while preserving existing notification and reminder records.

## Verify

Run `database/01-verify-database.sql`. Expected application table count: **24**. Expected foreign-key count: **25**. The script also lists foreign keys and checks that Guest/Admin role tables are not part of the design.

## Connection string

Default local instance:

```text
Server=localhost;Database=OptiPathDb;Trusted_Connection=True;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True
```

Named SQL Express instance example:

```text
Server=localhost\SQLEXPRESS;Database=OptiPathDb;Trusted_Connection=True;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True
```

Configure the value as a .NET User Secret, not in committed JSON files:

```cmd
cd /d C:\OptiPath\backend\OptiPath.Api
dotnet user-secrets set "ConnectionStrings:OptiPathDb" "Server=localhost;Database=OptiPathDb;Trusted_Connection=True;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True"
```

For local development, `TrustServerCertificate=True` may be used with the local certificate setup. Do not copy this setting blindly into a production connection string.

## Runtime database permissions

For a class/local development project, Windows Authentication is sufficient to verify the design. For a deployed application, create a separate SQL login/user with only the permissions the API needs (SELECT, INSERT, UPDATE, DELETE on application tables); do not use the SQL Server `sa` account or a sysadmin login from the API. A placeholder grant script is included at `database/02-application-user-permissions.template.sql`; edit the login name to match your secure server-side login before running it.

## SQL Server differences from the teammate's MySQL draft

| MySQL draft | SQL Server version in this package |
|---|---|
| `AUTO_INCREMENT` | `IDENTITY(1,1)` |
| `BOOLEAN` | `BIT` |
| `VARCHAR`/`TEXT` | `NVARCHAR`/`NVARCHAR(MAX)` |
| `TIMESTAMP` for date-time | `DATETIME2` (SQL Server `TIMESTAMP` means `ROWVERSION`) |
| `ENGINE=InnoDB` | Not applicable |
| `DROP DATABASE IF EXISTS` | Not used; this script preserves existing DBs |
| nullable unique `scan_id` | Filtered unique index where `scan_id IS NOT NULL` |

## Data model corrections

- `PASSWORD_RESET_CODE` stores a BCrypt-hashed verification code and SHA-256-hashed reset token, never a raw code or reset token.
- `EMAIL_VERIFICATION_CODE` stores a BCrypt-hashed registration verification code with expiry, attempt count, use state, and account ownership.
- `NOTIFICATION` includes `is_read` and `read_at` for the in-app notification screen.
- `MEAL_ITEM` stores nutrient snapshots as consumed at logging time.
- `USER_STREAK` stores current streak, longest streak, and last qualifying date. The current implementation defines a streak day as a calendar day with at least one saved meal.
- Initial weight from onboarding is stored as the first `WEIGHT_LOG` row. `USER_PROFILE` is not a second source of truth for weight.
- `DAILY_SUMMARY` stores the daily calories and target snapshot for chart/adherence display; its totals are recalculated from the saved meal-item snapshots.
