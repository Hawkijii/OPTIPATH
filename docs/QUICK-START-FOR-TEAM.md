# OptiPath quick start for teammates

Use this after cloning the private repository. All commands below are for **Windows CMD**. Replace `C:\OptiPath` with the folder where you cloned the project.

## 1. Prerequisites

Install Git, Node.js 22.12+, .NET 10 SDK, SQL Server 2019+ (Developer or Express), and VS Code with the MSSQL extension or SQL Server Management Studio.

Verify in CMD:

```cmd
node --version
npm --version
dotnet --version
git --version
```

## 2. Clone and install the frontend

```cmd
git clone YOUR_PRIVATE_REPOSITORY_URL
cd OPTIPATH
npm install
copy .env.example .env.local
```

The frontend API address defaults to `/api`, which Vite proxies to `https://localhost:7001` on the development computer. This also supports phone testing through the computer's LAN address without making the phone call its own `localhost`. Keep `.env.local` local; never push it. The first successful `npm install` creates `package-lock.json`; commit it once so future clones can use `npm ci`.

## 3. Start SQL Server and create the database

Press `Win + R`, enter `services.msc`, and confirm the SQL Server Database Engine service is **Running** (`SQL Server (MSSQLSERVER)` for a default instance or `SQL Server (SQLEXPRESS)` for Express).

Open VS Code's MSSQL query window or SSMS and connect using Windows Authentication. Execute SQL scripts in the SQL editor, **not CMD**.

- New/fresh local database: execute `database/00-create-database.sql`, then `database/01-verify-database.sql`. Optionally run `database/01-food-catalogue-seed.sql` to add the curated catalogue; it preserves existing foods.
- Existing pre-email-verification OptiPath database: execute `database/03-email-verification-migration.sql`, then `database/08-remove-feedback-table-migration.sql` before running the updated API.
- Existing database with the current application tables: execute `database/04-meal-schema-migration.sql`, `database/06-application-schema-migration.sql`, and `database/08-remove-feedback-table-migration.sql`, then `database/01-verify-database.sql`. The first two add missing API columns; the last permanently drops the retired `FEEDBACK` table and its rows.
- Before running the notification updates against an existing database, execute `database/05-notification-events-migration.sql`, then `database/01-verify-database.sql`. It adds idempotency support and allows water reminders without replacing existing rows.

Do not run a reset against a database that already contains data. Expected current schema: 24 application tables and 25 foreign keys. For SQL Express, note the instance name (usually `localhost\SQLEXPRESS`) for the connection string below.

## 4. Configure backend secrets on this laptop

Open a new CMD window:

```cmd
cd /d C:\OptiPath\backend\OptiPath.Api
dotnet user-secrets set "ConnectionStrings:OptiPathDb" "Server=localhost;Database=OptiPathDb;Trusted_Connection=True;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True"
```

For SQL Express, replace `Server=localhost` with `Server=localhost\SQLEXPRESS` (or the actual SQL instance name).

Generate a private JWT key for this laptop:

```cmd
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"
```

Copy the generated value, then:

```cmd
dotnet user-secrets set "Jwt:SigningKey" "PASTE_THIS_LAPTOPS_GENERATED_KEY"
```

### Optional external services

- **Real email inbox delivery:** configure the team's restricted Resend API key and verified sender. If no email provider is configured in Development, one-time registration/reset codes are logged in the API terminal for local testing.

  ```cmd
  dotnet user-secrets set "Email:ResendApiKey" "YOUR_RESTRICTED_RESEND_API_KEY"
  dotnet user-secrets set "Email:From" "OptiPath <no-reply@YOUR_VERIFIED_DOMAIN>"
  ```

- **AI food image analysis:** required only for the image scanner. Without this key, use **Add Food Manually**.

  ```cmd
  dotnet user-secrets set "FoodAnalysis:ApiKey" "YOUR_AI_ANALYSIS_SERVICE_KEY"
  ```

The email key and AI scanner key are separate. Never paste keys into source files, `.env.local`, GitHub, screenshots, or chat. SQL food-name search and barcode lookup use the local database catalogue; they are not connected to an external live food/barcode service.

## 5. Build and run the backend

Still in `backend/OptiPath.Api`:

```cmd
dotnet restore
dotnet build
dotnet dev-certs https --trust
dotnet run --launch-profile OptiPath.Api
```

Expected local endpoints while the API is running:

- Health and SQL connectivity: `https://localhost:7001/api/health` — expect `status: healthy` and `database: connected`.
- Swagger in Development: `https://localhost:7001/swagger`.

Do not continue to the frontend until the health endpoint reports a healthy database connection.

## 6. Run the frontend

Open a second CMD window at the project root:

```cmd
cd /d C:\OptiPath
npm run dev
```

Open `http://localhost:5173`. Keep the API CMD window running. Vite uses a strict 5173 port because the API CORS allowlist expects that origin.

## 7. Final checks

From the project root:

```cmd
npm test
npm run build
```

From `backend/OptiPath.Api`:

```cmd
dotnet build
```

Test the main app at phone (390 px), tablet (768 px), and desktop (1366 px) widths. Use `docs/FINAL-TEST-CHECKLIST.md` for authentication, meal CRUD, scan, security, accessibility, and responsive checks.

## 8. Database backup and restore rehearsal

Read `docs/BACKUP-AND-RECOVERY-GUIDE.md`. In summary: create a full timestamped backup, confirm `RESTORE VERIFYONLY WITH CHECKSUM`, restore only into the separate `OptiPathDb_RestoreTest` database, then run `02-verify-restored-database.sql` and confirm `DBCC CHECKDB` is clean. Until this has been run successfully on your SQL Server, describe backup/restore as **scripts prepared; recovery rehearsal pending**, not as tested.

## Daily start after setup

**CMD 1 — API**

```cmd
cd /d C:\OptiPath\backend\OptiPath.Api
dotnet run --launch-profile OptiPath.Api
```

**CMD 2 — frontend**

```cmd
cd /d C:\OptiPath
npm run dev
```

Stop both with `Ctrl + C`.
