/*
  Safely align existing databases with the current FOOD, EXERCISE_LOG,
  and DAILY_SUMMARY EF models. Existing rows are preserved.
  Safe to run repeatedly.
*/
USE [OptiPathDb];
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.FOOD', N'U') IS NULL
        THROW 51000, 'Required table dbo.FOOD does not exist. Apply the base database schema first.', 1;

    IF COL_LENGTH(N'dbo.FOOD', N'ingredients') IS NULL
        ALTER TABLE dbo.FOOD ADD ingredients NVARCHAR(2000) NULL;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.FOOD')
          AND c.name = N'ingredients'
          AND t.name = N'nvarchar'
          AND c.max_length = 4000
          AND c.is_nullable = 1
    )
        THROW 51001, 'dbo.FOOD.ingredients exists but does not match the expected nullable NVARCHAR(2000) definition.', 1;

    IF COL_LENGTH(N'dbo.FOOD', N'common_allergens') IS NULL
        ALTER TABLE dbo.FOOD ADD common_allergens NVARCHAR(500) NULL;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.FOOD')
          AND c.name = N'common_allergens'
          AND t.name = N'nvarchar'
          AND c.max_length = 1000
          AND c.is_nullable = 1
    )
        THROW 51002, 'dbo.FOOD.common_allergens exists but does not match the expected nullable NVARCHAR(500) definition.', 1;

    IF OBJECT_ID(N'dbo.EXERCISE_LOG', N'U') IS NULL
        THROW 51003, 'Required table dbo.EXERCISE_LOG does not exist. Apply the base database schema first.', 1;

    IF COL_LENGTH(N'dbo.EXERCISE_LOG', N'notes') IS NULL
        ALTER TABLE dbo.EXERCISE_LOG ADD notes NVARCHAR(200) NULL;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.EXERCISE_LOG')
          AND c.name = N'notes'
          AND t.name = N'nvarchar'
          AND c.max_length = 400
          AND c.is_nullable = 1
    )
        THROW 51004, 'dbo.EXERCISE_LOG.notes exists but does not match the expected nullable NVARCHAR(200) definition.', 1;

    IF OBJECT_ID(N'dbo.DAILY_SUMMARY', N'U') IS NULL
        THROW 51005, 'Required table dbo.DAILY_SUMMARY does not exist. Apply the base database schema first.', 1;

    IF COL_LENGTH(N'dbo.DAILY_SUMMARY', N'total_protein_g') IS NULL
        ALTER TABLE dbo.DAILY_SUMMARY ADD total_protein_g DECIMAL(8,2) NOT NULL
            CONSTRAINT df_daily_summary_protein DEFAULT (0) WITH VALUES;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.DAILY_SUMMARY')
          AND c.name = N'total_protein_g'
          AND t.name = N'decimal'
          AND c.precision = 8
          AND c.scale = 2
          AND c.is_nullable = 0
    )
        THROW 51006, 'dbo.DAILY_SUMMARY.total_protein_g exists but does not match the expected non-null DECIMAL(8,2) definition.', 1;

    IF COL_LENGTH(N'dbo.DAILY_SUMMARY', N'total_carbs_g') IS NULL
        ALTER TABLE dbo.DAILY_SUMMARY ADD total_carbs_g DECIMAL(8,2) NOT NULL
            CONSTRAINT df_daily_summary_carbs DEFAULT (0) WITH VALUES;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.DAILY_SUMMARY')
          AND c.name = N'total_carbs_g'
          AND t.name = N'decimal'
          AND c.precision = 8
          AND c.scale = 2
          AND c.is_nullable = 0
    )
        THROW 51007, 'dbo.DAILY_SUMMARY.total_carbs_g exists but does not match the expected non-null DECIMAL(8,2) definition.', 1;

    IF COL_LENGTH(N'dbo.DAILY_SUMMARY', N'total_fat_g') IS NULL
        ALTER TABLE dbo.DAILY_SUMMARY ADD total_fat_g DECIMAL(8,2) NOT NULL
            CONSTRAINT df_daily_summary_fat DEFAULT (0) WITH VALUES;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.DAILY_SUMMARY')
          AND c.name = N'total_fat_g'
          AND t.name = N'decimal'
          AND c.precision = 8
          AND c.scale = 2
          AND c.is_nullable = 0
    )
        THROW 51008, 'dbo.DAILY_SUMMARY.total_fat_g exists but does not match the expected non-null DECIMAL(8,2) definition.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, NUMERIC_PRECISION, NUMERIC_SCALE, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = N'dbo'
  AND (
      (TABLE_NAME = N'FOOD' AND COLUMN_NAME IN (N'ingredients', N'common_allergens'))
      OR (TABLE_NAME = N'EXERCISE_LOG' AND COLUMN_NAME = N'notes')
      OR (TABLE_NAME = N'DAILY_SUMMARY' AND COLUMN_NAME IN (N'total_protein_g', N'total_carbs_g', N'total_fat_g'))
  )
ORDER BY TABLE_NAME, COLUMN_NAME;
GO
