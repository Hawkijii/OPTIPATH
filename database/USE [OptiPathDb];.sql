USE [OptiPathDb];
GO

SELECT
    DB_NAME() AS CurrentDatabase,
    (
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = 'dbo'
          AND TABLE_TYPE = 'BASE TABLE'
    ) AS TableCount,
    (
        SELECT COUNT(*)
        FROM sys.foreign_keys
    ) AS ForeignKeyCount,
    CASE
        WHEN OBJECT_ID('dbo.EMAIL_VERIFICATION_CODE', 'U') IS NOT NULL
        THEN 'EXISTS'
        ELSE 'MISSING'
    END AS EmailVerificationTable;