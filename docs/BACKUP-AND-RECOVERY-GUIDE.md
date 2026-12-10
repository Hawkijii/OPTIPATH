# OptiPath database backup and recovery guide

This is an operator/developer maintenance procedure, not a member-facing app feature. Database backups must stay outside GitHub and must never be placed in the React `public` folder.

## What this procedure covers

- Full SQL Server backup of `OptiPathDb` to a timestamped `.bak` file.
- `RESTORE VERIFYONLY` with checksums to check that SQL Server can read the backup set.
- A restore rehearsal into a separate database named `OptiPathDb_RestoreTest`.
- `DBCC CHECKDB` and schema-count checks against the restored copy.

A backup is not considered recovery-tested until the restore rehearsal and verification script both pass on a SQL Server instance. This is a full copy-only backup and a restore rehearsal; it is not point-in-time recovery and does not include transaction-log backup scheduling.

## Before the first backup

1. Choose a folder on the SQL Server machine, for example `C:\SqlBackups`.
2. Create that folder (or run `mkdir C:\SqlBackups` in CMD).
3. Find the SQL Server Database Engine service identity in Windows Services (`services.msc` → `SQL Server (...)` → Properties → **Log On**). Give that identity **Modify** permission on the backup folder. The SQL Server service, not VS Code or SSMS, writes the backup file.
4. In VS Code MSSQL or SSMS, connect to the same instance that hosts `OptiPathDb`.
5. Open `database/backup/01-backup-database.sql`. Change `@BackupDirectory` if needed, then execute the script. The SQL script runs on the SQL Server machine, so the path must be visible to that server's service account.

The script creates a filename similar to `OptiPathDb_FULL_20261202_213000.bak`. It does not overwrite earlier timestamped backups. The final result row shows the full file path. Keep the `.bak` on a protected drive and maintain a second copy on another protected device or storage location.

## Restore rehearsal — do not overwrite the working database

1. Locate the `.bak` created above.
2. Run this read-only command first, replacing the path with your exact backup path:

   ```sql
   RESTORE FILELISTONLY
   FROM DISK = N'C:\SqlBackups\OptiPathDb_FULL_YYYYMMDD_HHMMSS.bak';
   ```

3. Check the `LogicalName` values for the data and log files. The default names for this project's database are normally `OptiPathDb` and `OptiPathDb_log`. If your result differs, change `@LogicalDataFile` and `@LogicalLogFile` in `database/restore/01-restore-to-test-database.sql`.
4. Change `@BackupFile` in that script to the exact `.bak` path, then execute it.
5. The restore script creates a **new** `OptiPathDb_RestoreTest` database with new MDF/LDF file names. It stops if that target database already exists. It never drops, replaces, or changes `OptiPathDb`.
6. If the restored backup predates the feedback-table removal, execute `database/08-remove-feedback-table-migration.sql` while connected to `OptiPathDb_RestoreTest`.
7. Execute `database/restore/02-verify-restored-database.sql`. The restore script does not require the original `OptiPathDb` to remain online; it only needs the `.bak` file and correct logical file names. It refuses to overwrite an existing `OptiPathDb_RestoreTest` database.

Expected verification: `DBCC CHECKDB` returns no consistency errors, `ApplicationTableCount = 24`, `ForeignKeyCount = 25`, `HasEmailVerificationTable = 1`, `HasFeedbackTable = 0`, and the final message says the restore verification passed. User/meal row counts are included only to compare record counts; no personal field values are shown.

## Recovery of a real working database

Do not use the test-restore script to overwrite a database used by the team. For an actual recovery, stop the API first, confirm the target database and backup timestamp with the project owner, then use SQL Server Management Studio's **Restore Database** wizard or a reviewed restore script with an explicit maintenance window. Confirm the correct MDF/LDF paths and verify the restored database before restarting the API.

If only one teammate's local database is damaged, restore that teammate's own backup. Do not restore over another teammate's data or a shared/live database without agreement.

## Retention and security

- Keep a recent backup before schema migrations or significant data changes.
- Keep at least one independent copy separate from the machine hosting SQL Server.
- Restrict access because backups may contain account emails, profile data, nutrition logs, and data from retired tables such as `FEEDBACK`.
- Do not email `.bak` files, upload them to a public repo, or commit them to GitHub.
- `.gitignore` excludes `*.bak` and `*.trn`; still verify `git status` before pushing.
- A successful backup command does not prove disaster recovery. Record the date, server/instance, backup file, and result of the most recent restore rehearsal.

## Suggested evidence for the project review

Capture the successful backup result row, the `RESTORE VERIFYONLY` success, the restored test database in Object Explorer, the `DBCC CHECKDB` result, and the final 24-table / 25-foreign-key verification result. Hide email addresses and other personal data in screenshots.
