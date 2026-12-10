/*
  Validate the restored test copy. Read-only checks; no rows are changed.
  The source OptiPathDb database is not accessed or modified by this script.
*/
USE [master];
GO

IF DB_ID(N'OptiPathDb_RestoreTest') IS NULL
    THROW 51010, 'OptiPathDb_RestoreTest does not exist. Run the restore rehearsal first.', 1;

DBCC CHECKDB (N'OptiPathDb_RestoreTest') WITH NO_INFOMSGS, ALL_ERRORMSGS;
GO

USE [OptiPathDb_RestoreTest];
GO

DECLARE @ApplicationTableCount int;
DECLARE @ForeignKeyCount int;
DECLARE @HasEmailVerificationTable bit;
DECLARE @HasFeedbackTable bit;

SELECT @ApplicationTableCount = COUNT(*)
FROM sys.tables
WHERE schema_id = SCHEMA_ID(N'dbo')
  AND name IN (
    N'USER_ACCOUNT', N'GOAL', N'DIET_STYLE', N'FOOD', N'EXERCISE_TYPE',
    N'USER_PROFILE', N'USER_DIET_PREFERENCE', N'NUTRITION_TARGET', N'USER_SETTINGS',
    N'REMINDER', N'NOTIFICATION', N'PASSWORD_RESET_CODE', N'EMAIL_VERIFICATION_CODE', N'DATA_REQUEST',
    N'MEAL_SCAN', N'MEAL_LOG', N'MEAL_ITEM', N'SCAN_DETECTED_FOOD', N'EXERCISE_LOG',
    N'DAILY_LIFESTYLE_LOG', N'WEIGHT_LOG', N'DAILY_SUMMARY', N'PROGRESS_SUMMARY', N'USER_STREAK'
  );

SELECT @ForeignKeyCount = COUNT(*)
FROM sys.foreign_keys
WHERE parent_object_id IN (SELECT object_id FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo'));

SET @HasEmailVerificationTable = CASE WHEN OBJECT_ID(N'dbo.EMAIL_VERIFICATION_CODE', N'U') IS NULL THEN 0 ELSE 1 END;
SET @HasFeedbackTable = CASE WHEN OBJECT_ID(N'dbo.FEEDBACK', N'U') IS NULL THEN 0 ELSE 1 END;

SELECT
    DB_NAME() AS RestoredDatabase,
    @ApplicationTableCount AS ApplicationTableCount,
    @ForeignKeyCount AS ForeignKeyCount,
    @HasEmailVerificationTable AS HasEmailVerificationTable,
    @HasFeedbackTable AS HasFeedbackTable,
    (SELECT COUNT_BIG(*) FROM dbo.USER_ACCOUNT) AS UserAccountRows,
    (SELECT COUNT_BIG(*) FROM dbo.MEAL_LOG) AS MealLogRows,
    N'Counts are metadata/data-integrity checks only; no personal values are displayed.' AS Note;

IF @ApplicationTableCount <> 24
    THROW 51011, 'Restore verification failed: expected 24 application tables.', 1;
IF @ForeignKeyCount <> 25
    THROW 51012, 'Restore verification failed: expected 25 foreign keys.', 1;
IF @HasEmailVerificationTable = 0
    THROW 51013, 'Restore verification failed: EMAIL_VERIFICATION_CODE is missing. Restore a backup taken after the email migration.', 1;
IF @HasFeedbackTable = 1
    THROW 51014, 'Restore verification failed: FEEDBACK is retired. Apply 08-remove-feedback-table-migration.sql to the restored copy.', 1;

PRINT 'OptiPath restore verification passed.';
GO
