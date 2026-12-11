# OptiPath

OptiPath is a user-focused nutrition tracking application built with React + Vite, ASP.NET Core Minimal API (.NET 10), and SQL Server. It supports email/password accounts, email verification, password recovery, meal logging, food-image analysis with user review, activity tracking, and progress summaries.

## Technology

- Frontend: React 19, Vite 8, JavaScript, Lucide React
- Backend: ASP.NET Core Minimal API (.NET 10)
- Database: Microsoft SQL Server 2019+
- Authentication: ASP.NET Core API, BCrypt password hashes, JWT access tokens
- Transactional email: Resend API (configured only in local .NET User Secrets)

## Requirements

- Node.js 22.12+ and npm
- .NET 10 SDK
- SQL Server 2019 Developer or SQL Server Express
- VS Code with the SQL Server (mssql) extension, or SQL Server Management Studio

## First-time local setup (Windows CMD)

1. Install the requirements above.
2. Create the database by running `database/00-create-database.sql` against your local SQL Server instance. The base schema includes the nutrition metadata columns required by the API.
3. Run `database/01-verify-database.sql` and confirm 24 application tables and 25 foreign keys.
4. Copy `.env.example` to `.env.local` in the repository root. The default `/api` address uses Vite's proxy to reach the local backend.
5. Configure backend secrets from the `backend/OptiPath.Api` folder using `dotnet user-secrets` (see `docs/START-HERE-CLASSMATE-LAPTOP.md`).
6. Run `npm install` in the repository root. On the first successful install this creates `package-lock.json`; commit it so later clones can use `npm ci`.
7. Run `dotnet restore` and `dotnet build` in `backend/OptiPath.Api`.
8. Run `npm test` and `npm run build` from the repository root.
9. Start the API with `dotnet run --launch-profile OptiPath.Api`.
10. In a second CMD window, run `npm run dev` from the repository root.
11. Open `http://localhost:5173`. For phone testing, open the computer's LAN address on port 5173 while the API and Vite are running; the same-origin `/api` proxy keeps API requests pointed at the computer instead of the phone's `localhost`. This HTTP LAN address is not a secure context, so browser voice input and other protected microphone APIs require HTTPS with a certificate trusted by the phone. Allowing microphone permission does not enable them over HTTP; the phone keyboard's dictation microphone can be used as a temporary alternative.

To load the curated food catalogue after creating the database, run `database/01-food-catalogue-seed.sql`. It inserts the catalogue only when PhilFCT rows are absent and does not delete existing foods.

### Existing OptiPath database

If the database already exists from an earlier version, do **not** run a destructive reset. Execute `database/03-email-verification-migration.sql` once, then `database/08-remove-feedback-table-migration.sql`. The first adds email verification; the second permanently drops the retired FEEDBACK table and its rows.

For an existing database with the current application tables, execute `database/04-meal-schema-migration.sql`, `database/06-application-schema-migration.sql`, and `database/08-remove-feedback-table-migration.sql`. The schema migrations add missing columns; the feedback migration permanently deletes the retired FEEDBACK table and its rows. Then run `database/01-verify-database.sql`.

Apply `database/05-notification-events-migration.sql` to an existing database before running the updated API. It adds a nullable notification event key with a filtered unique index and enables water reminder preferences without deleting existing notification or reminder data. Then run `database/01-verify-database.sql`.

## Daily start after initial setup

**CMD 1 — API**

```cmd
cd /d C:\OptiPath\backend\OptiPath.Api
dotnet run
```

**CMD 2 — frontend**

```cmd
cd /d C:\OptiPath
npm run dev
```

Replace `C:\OptiPath` with the folder where you cloned the repository.

## Database backup and restore

The application does not expose database backup/restore controls to ordinary users. Backup and recovery are SQL Server operator tasks. Use `docs/BACKUP-AND-RECOVERY-GUIDE.md` and the scripts in `database/backup/` and `database/restore/`. The restore rehearsal creates a separate `OptiPathDb_RestoreTest` database and does not overwrite the working database.

## Important security notes

- Never commit `.env.local`, .NET User Secrets, API keys, JWT signing keys, private service credentials, or database backups.
- Every developer configures their own local SQL Server connection and JWT signing key.
- Use a restricted sending-only email API key in .NET User Secrets. Verify the sender domain before sending to arbitrary email addresses.
- AI food-analysis results are estimates. The user must review and correct detected foods and portions before saving a meal.
- Never store passwords or API keys in logs or source files. One-time codes are stored as hashes; in Development only, when email delivery is not configured, a code is printed in the API terminal for local testing. Do not use that fallback in production.

## Useful documentation

- `docs/CHANGELOG-UPDATED-2026-12-02.md`
- `docs/START-HERE-CLASSMATE-LAPTOP.md`
- `docs/QUICK-START-FOR-TEAM.md`
- `docs/EMAIL-SETUP-RESEND.md`
- `docs/API-CONTRACT.md`
- `docs/ERD.md`
- `docs/DATABASE-DATA-DICTIONARY.md`
- `docs/SECURITY-AND-PRIVACY.md`
- `docs/AI-FOOD-SCANNER-SETUP.md`
- `docs/FINAL-TEST-CHECKLIST.md`
- `docs/BACKUP-AND-RECOVERY-GUIDE.md`
- `docs/KNOWN-LIMITATIONS.md`
- `docs/GITHUB-PUSH-GUIDE.md`
       












