/*
  Safely align existing databases with MealLog and ProgressSummary EF models.
  Adds only nullable columns; preserves all existing records.
  Safe to run repeatedly.
*/
USE [OptiPathDb];
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.MEAL_LOG', N'U') IS NULL
        THROW 51000, 'Required table dbo.MEAL_LOG does not exist. Apply the base database schema first.', 1;

    IF COL_LENGTH(N'dbo.MEAL_LOG', N'notes') IS NULL
        ALTER TABLE dbo.MEAL_LOG ADD notes NVARCHAR(200) NULL;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.MEAL_LOG')
          AND c.name = N'notes'
          AND t.name = N'nvarchar'
          AND c.max_length = 400
          AND c.is_nullable = 1
    )
        THROW 51001, 'dbo.MEAL_LOG.notes exists but does not match the expected nullable NVARCHAR(200) definition.', 1;

    IF OBJECT_ID(N'dbo.PROGRESS_SUMMARY', N'U') IS NULL
        THROW 51002, 'Required table dbo.PROGRESS_SUMMARY does not exist. Apply the base database schema first.', 1;

    IF COL_LENGTH(N'dbo.PROGRESS_SUMMARY', N'avg_kcal') IS NULL
        ALTER TABLE dbo.PROGRESS_SUMMARY ADD avg_kcal DECIMAL(9,2) NULL;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.PROGRESS_SUMMARY')
          AND c.name = N'avg_kcal'
          AND t.name = N'decimal'
          AND c.precision = 9
          AND c.scale = 2
          AND c.is_nullable = 1
    )
        THROW 51003, 'dbo.PROGRESS_SUMMARY.avg_kcal exists but does not match the expected nullable DECIMAL(9,2) definition.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

SELECT N'MEAL_LOG.notes' AS ColumnName, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = N'MEAL_LOG' AND COLUMN_NAME = N'notes'
UNION ALL
SELECT N'PROGRESS_SUMMARY.avg_kcal', DATA_TYPE, NULL, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = N'PROGRESS_SUMMARY' AND COLUMN_NAME = N'avg_kcal';
GO
