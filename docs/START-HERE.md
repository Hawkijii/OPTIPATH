# Start here — local development

This project is a React + Vite frontend in the repository root, an ASP.NET Core Minimal API (.NET 10) under `backend/OptiPath.Api`, and a SQL Server database under `OptiPathDb`.

For the complete CMD-first setup for a teammate's laptop, follow [`START-HERE-CLASSMATE-LAPTOP.md`](START-HERE-CLASSMATE-LAPTOP.md).

## Existing local development machine

If SQL Server, the database, and .NET User Secrets are already configured, open two CMD windows.

**CMD 1 — API**

```cmd
cd /d C:\Users\ralph\Documents\OPTIPATH\backend\OptiPath.Api
dotnet run
```

**CMD 2 — frontend**

```cmd
cd /d C:\Users\ralph\Documents\OPTIPATH
npm run dev
```

Open `http://localhost:5173`. Check `https://localhost:7001/api/health` for `status: healthy` and `database: connected`.

If using a database created before email verification, run `database/03-email-verification-migration.sql` once. For any database that still has the retired `FEEDBACK` table, back it up and run `database/08-remove-feedback-table-migration.sql`; this permanently deletes that table's rows.

## Secrets

Configure secrets in `backend/OptiPath.Api` with `dotnet user-secrets`. See [`EMAIL-SETUP-RESEND.md`](EMAIL-SETUP-RESEND.md) for account verification and password-recovery email setup, and the classmate setup guide for SQL Server, JWT, and optional food-image analysis configuration. Never commit real keys.
