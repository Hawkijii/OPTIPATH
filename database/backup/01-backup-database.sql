/*
  OptiPath SQL Server full backup
  Run in SSMS / VS Code MSSQL while connected to the SQL Server instance.

  Before running:
  1. Create C:\SqlBackups on the SQL Server machine (not merely on a different PC).
  2. Grant the SQL Server Database Engine service account Modify permission on it.
  3. Change @BackupDirectory below if you use another folder.

  Creates a timestamped backup file and verifies its readability. It does not
  overwrite an existing backup and does not change the live database.
*/
USE [master];
GO

DECLARE @DatabaseName sysname = N'OptiPathDb';
DECLARE @BackupDirectory nvarchar(4000) = N'C:\SqlBackups';
DECLARE @Timestamp char(15) =
    CONVERT(char(8), GETDATE(), 112) + N'_' + REPLACE(CONVERT(char(8), GETDATE(), 108), N':', N'');
DECLARE @BackupFile nvarchar(4000);

IF DB_ID(@DatabaseName) IS NULL
    THROW 51000, 'OptiPathDb does not exist on this SQL Server instance.', 1;

IF RIGHT(@BackupDirectory, 1) NOT IN (N'\', N'/')
    SET @BackupDirectory += N'\';

SET @BackupFile = @BackupDirectory + N'OptiPathDb_FULL_' + @Timestamp + N'.bak';

BACKUP DATABASE @DatabaseName
TO DISK = @BackupFile
WITH COPY_ONLY, CHECKSUM, STATS = 10;

RESTORE VERIFYONLY
FROM DISK = @BackupFile
WITH CHECKSUM;

SELECT
    @DatabaseName AS DatabaseBackedUp,
    @BackupFile AS BackupFile,
    N'Backup completed and RESTORE VERIFYONLY passed.' AS Result,
    SYSUTCDATETIME() AS VerifiedAtUtc;
GO
