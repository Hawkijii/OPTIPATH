/*
  SAFE OptiPath restore rehearsal.

  This script restores to OptiPathDb_RestoreTest only. It will STOP if that
  database name already exists. It will not replace or modify OptiPathDb.

  Before running:
  1. Run RESTORE FILELISTONLY against your backup and confirm the logical names.
  2. Replace @BackupFile with the full .bak path.
  3. If the logical names are not OptiPathDb and OptiPathDb_log, update them.
  4. Ensure the SQL Server service account can read the backup file.
*/
USE [master];
GO

DECLARE @BackupFile nvarchar(4000) = N'C:\SqlBackups\REPLACE_WITH_YOUR_BACKUP_FILE.bak';
DECLARE @TargetDatabase sysname = N'OptiPathDb_RestoreTest';
DECLARE @LogicalDataFile sysname = N'OptiPathDb';
DECLARE @LogicalLogFile sysname = N'OptiPathDb_log';
DECLARE @DataDirectory nvarchar(4000) = CONVERT(nvarchar(4000), SERVERPROPERTY('InstanceDefaultDataPath'));
DECLARE @LogDirectory nvarchar(4000) = CONVERT(nvarchar(4000), SERVERPROPERTY('InstanceDefaultLogPath'));
DECLARE @Timestamp char(15) =
    CONVERT(char(8), GETDATE(), 112) + N'_' + REPLACE(CONVERT(char(8), GETDATE(), 108), N':', N'');
DECLARE @DataPath nvarchar(4000);
DECLARE @LogPath nvarchar(4000);
DECLARE @Sql nvarchar(max);

IF DB_ID(@TargetDatabase) IS NOT NULL
    THROW 51001, 'OptiPathDb_RestoreTest already exists. Choose a new test database name; this script will not overwrite it.', 1;

IF @BackupFile = N'C:\SqlBackups\REPLACE_WITH_YOUR_BACKUP_FILE.bak'
    THROW 51002, 'Replace @BackupFile with the full path to an existing backup file before running this script.', 1;

-- Fallback to the SQL Server master database file locations if default paths are not configured.
IF NULLIF(@DataDirectory, N'') IS NULL
BEGIN
    SELECT TOP (1)
        @DataDirectory = LEFT(physical_name, LEN(physical_name) - CHARINDEX(N'\', REVERSE(physical_name)) + 1)
    FROM sys.master_files
    WHERE database_id = DB_ID(N'master') AND type = 0
    ORDER BY file_id;
END;

IF NULLIF(@LogDirectory, N'') IS NULL
    SET @LogDirectory = @DataDirectory;

IF @DataDirectory IS NULL OR @LogDirectory IS NULL
    THROW 51003, 'Could not determine SQL Server data/log folders. Set explicit paths in this script before running.', 1;

IF RIGHT(@DataDirectory, 1) NOT IN (N'\', N'/') SET @DataDirectory += N'\';
IF RIGHT(@LogDirectory, 1) NOT IN (N'\', N'/') SET @LogDirectory += N'\';

SET @DataPath = @DataDirectory + N'OptiPathDb_RestoreTest_' + @Timestamp + N'.mdf';
SET @LogPath = @LogDirectory + N'OptiPathDb_RestoreTest_' + @Timestamp + N'_log.ldf';

-- RESTORE ... MOVE requires file-name literals. Quote the dynamic values safely.
SET @Sql = N'RESTORE DATABASE ' + QUOTENAME(@TargetDatabase)
    + N' FROM DISK = N''' + REPLACE(@BackupFile, N'''', N'''''') + N''' WITH '
    + N'MOVE N''' + REPLACE(@LogicalDataFile, N'''', N'''''') + N''' TO N'''
        + REPLACE(@DataPath, N'''', N'''''') + N''', '
    + N'MOVE N''' + REPLACE(@LogicalLogFile, N'''', N'''''') + N''' TO N'''
        + REPLACE(@LogPath, N'''', N'''''') + N''', '
    + N'RECOVERY, CHECKSUM, STATS = 10;';

EXEC (@Sql);

SELECT
    @TargetDatabase AS RestoredDatabase,
    @BackupFile AS SourceBackup,
    @DataPath AS RestoredDataFile,
    @LogPath AS RestoredLogFile,
    N'Restore completed into a separate test database.' AS Result;
GO
