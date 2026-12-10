# OptiPath — teammate setup (Windows CMD)

This repository uses one React/Vite frontend at the repository root, an ASP.NET Core API under `backend/OptiPath.Api`, and SQL scripts under `database/`. Do not create a nested Vite app or move `src` into another folder.

## 1. Install prerequisites once

Install:

- Node.js 22.12 or later (includes npm)
- .NET 10 SDK
- SQL Server 2019 Developer or SQL Server Express
- VS Code with the SQL Server (mssql) extension, or SQL Server Management Studio
- Git

Open CMD and confirm:

```cmd
node --version
npm --version
dotnet --version
git --version
```

The .NET command should report a 10.x SDK.

## 2. Clone the repository

```cmd
git clone YOUR_PRIVATE_REPOSITORY_URL
cd OPTIPATH
```

Use the folder name actually created by Git if it differs from `OPTIPATH`.

## 3. Install frontend packages

From the repository root (the folder containing `package.json`):

```cmd
npm install
copy .env.example .env.local
```

The default `.env.local` uses `/api`, which Vite proxies to `https://localhost:7001` on the development computer. For phone testing, open the computer's LAN address on port 5173; the proxy ensures API requests still reach the computer. Keep `.env.local` local; it is ignored by Git. The first successful `npm install` creates `package-lock.json`; commit that generated lockfile so future clones can use `npm ci` and install the same dependency versions.

## 4. Start and create/migrate the local SQL Server database

First confirm the SQL Server Database Engine service is running:

1. Press `Win + R`, type `services.msc`, and press Enter.
2. Find `SQL Server (MSSQLSERVER)` for a default instance, or `SQL Server (SQLEXPRESS)` for the Express named instance.
3. Its status should be **Running**. If it is stopped, right-click that SQL Server service and choose **Start**.
4. Open VS Code and connect with the MSSQL extension using Windows Authentication. Use `localhost` for the default instance or `localhost\SQLEXPRESS` for the common Express instance name.

Run the `.sql` files from the VS Code MSSQL query window or SSMS, **not in CMD**. Check that the query is connected to the intended local server before executing a script.

**Fresh local database:** execute these scripts in order:

1. `database/00-create-database.sql`
2. `database/01-verify-database.sql`

Expected structure: 24 application tables and 25 foreign keys. Refresh the `OptiPathDb > Tables` node in Object Explorer after the scripts finish. The `EMAIL_VERIFICATION_CODE` table is linked to `USER_ACCOUNT` by a foreign key.

**If the teammate already has an earlier OptiPath database:** execute `database/03-email-verification-migration.sql` if email verification is not present, then execute `database/08-remove-feedback-table-migration.sql`. The latter permanently drops the retired `FEEDBACK` table and its rows. Run `database/01-verify-database.sql` afterward.

If the SQL Server instance is named, for example `SQLEXPRESS`, use that exact instance name in the connection string below.

Before continuing, run `database/01-verify-database.sql` and check the connected server name and current database in its first result. Do not run `00-create-database.sql` as a reset on a database that already contains data.

## 5. Configure backend secrets on this laptop

Open a new CMD window:

```cmd
cd /d C:\OptiPath\backend\OptiPath.Api
```

Replace `C:\OptiPath` with the actual clone folder.

Set the local SQL Server connection string. For a default local instance:

```cmd
dotnet user-secrets set "ConnectionStrings:OptiPathDb" "Server=localhost;Database=OptiPathDb;Trusted_Connection=True;Encrypt=True;TrustServerCertificate=True;MultipleActiveResultSets=True"
```

For SQL Server Express, use `Server=localhost\SQLEXPRESS` or the actual instance name.

Generate a unique JWT signing key for this laptop:

```cmd
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"
```

Copy the generated output and save it:

```cmd
dotnet user-secrets set "Jwt:SigningKey" "PASTE_THIS_LAPTOPS_GENERATED_KEY"
```

**Email delivery is optional for a local Development run.** Without a Resend key, the API writes the 6-digit registration/password-reset code to the API terminal. This lets every teammate test the flow without sharing the group's provider credential. For a real inbox test only, use the restricted sending-only key and the sender address that is already verified in the provider dashboard:

```cmd
dotnet user-secrets set "Email:ResendApiKey" "YOUR_RESTRICTED_RESEND_API_KEY"
dotnet user-secrets set "Email:From" "OptiPath <no-reply@YOUR_VERIFIED_DOMAIN>"
```

Never place the key in source code, `.env.local`, `appsettings.json`, screenshots, or GitHub. Do not send from an unverified address. See [`EMAIL-SETUP-RESEND.md`](EMAIL-SETUP-RESEND.md) for the real inbox test.

Optional food-image analysis configuration:

```cmd
dotnet user-secrets set "FoodAnalysis:ApiKey" "YOUR_AI_ANALYSIS_SERVICE_KEY"
```

Without this optional key, email/password authentication, manual food entry, diary, activity, and other non-scan features should remain available. Image analysis will report that configuration is required. The AI food-analysis key is separate from the Resend email key. Never paste either key into GitHub or this chat.

For a teammate who does not have permission to use the shared AI provider key, skip this step and use **Add Food Manually** during the demo.

## 6. Build and start the API

From `backend/OptiPath.Api`:

```cmd
dotnet restore
dotnet build
dotnet dev-certs https --trust
dotnet run
```

If Windows asks to trust the development certificate, approve it. The API normally listens at:

- Health: `https://localhost:7001/api/health`
- Swagger: `https://localhost:7001/swagger`

Open the health URL. Expected result includes `status: healthy` and `database: connected`. Do not register a presentation account until the database is connected. You can also open Swagger at `https://localhost:7001/swagger` while the API is running in Development.

## 7. Start the frontend

Open a second CMD window at the repository root:

```cmd
cd /d C:\OptiPath
npm run dev
```

Open the Vite local URL, normally `http://localhost:5173`.

## 8. Test the main flows

1. Register with a test email, password and profile.
2. Check the email inbox for the six-digit confirmation code.
3. Verify the address, then sign in.
4. Test a wrong password and an unverified account.
5. Use Forgot Password, receive a separate reset code, verify it, and set a new password.
6. Search for food manually and add a meal to the diary.
7. Test camera/photo upload, review estimated foods, correct portions, and only then save.
8. Check profile, activity, notifications, progress, and settings.
9. Test at phone, tablet, and desktop browser widths. On desktop, check the sidebar and wider workspace; at narrow widths, confirm the mobile bottom navigation and original phone layout still work.
10. Run `npm test` and `npm run build` from the repository root.
11. Run the backup/restore rehearsal in `docs/BACKUP-AND-RECOVERY-GUIDE.md` before claiming recovery has been tested.

For local Development only, if the email service is not configured, the API writes the verification/reset code to its terminal. For a real inbox test, configure the verified sender and rotated API key first.

## 9. Daily start after first-time setup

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

Stop each process with `Ctrl+C`.

## Database backup/recovery before review

The project includes a timestamped SQL Server backup script and a safe restore rehearsal. Follow `BACKUP-AND-RECOVERY-GUIDE.md`. The restore script targets a separate `OptiPathDb_RestoreTest` database and stops if that target already exists. Capture the verification output as review evidence. A SQL backup file is not part of the Git clone and must never be pushed.

## Security checklist

- Never commit `.env.local`, .NET User Secrets, API keys, JWT keys, `node_modules`, `bin`, `obj`, or database backups.
- Each laptop uses its own SQL Server database and JWT signing key.
- The email API key is a secret; configure it locally and rotate any key that has been exposed in chat, screenshots, or commits.
- Do not share production or personal account data in the class demo; use synthetic test accounts.

## Push this clone to the private GitHub repository

Run these commands from the repository root only after reviewing `git status`:

```cmd
git status --short
git add .
git status --short
git commit -m "Prepare OptiPath project handoff"
git branch -M main
git remote add origin YOUR_PRIVATE_REPOSITORY_URL
git push -u origin main
```

If `origin` already exists, use `git remote set-url origin YOUR_PRIVATE_REPOSITORY_URL` instead of `git remote add origin ...`. Never use `git add -f` for secrets or database files. Confirm `.env.local`, `.bak`, `.mdf`, `.ldf`, `bin`, `obj`, and `node_modules` do not appear in the staged changes. See [`GITHUB-PUSH-GUIDE.md`](GITHUB-PUSH-GUIDE.md).
