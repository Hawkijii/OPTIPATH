USE [OptiPathDb];
GO

SELECT @@SERVERNAME AS ConnectedServer, DB_NAME() AS CurrentDatabase,
       SUSER_SNAME() AS ConnectedLogin, SYSUTCDATETIME() AS CheckedAtUtc;
GO

SELECT COUNT(*) AS ApplicationTableCount
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_TYPE = N'BASE TABLE'
  AND TABLE_NAME IN (
    N'USER_ACCOUNT', N'GOAL', N'DIET_STYLE', N'FOOD', N'EXERCISE_TYPE',
    N'USER_PROFILE', N'USER_DIET_PREFERENCE', N'NUTRITION_TARGET', N'USER_SETTINGS',
    N'REMINDER', N'NOTIFICATION', N'PASSWORD_RESET_CODE', N'EMAIL_VERIFICATION_CODE', N'FEEDBACK', N'DATA_REQUEST',
    N'MEAL_SCAN', N'MEAL_LOG', N'MEAL_ITEM', N'SCAN_DETECTED_FOOD', N'EXERCISE_LOG',
    N'DAILY_LIFESTYLE_LOG', N'WEIGHT_LOG', N'DAILY_SUMMARY', N'PROGRESS_SUMMARY', N'USER_STREAK'
  );
GO

SELECT COUNT(*) AS ForeignKeyCount
FROM sys.foreign_keys
WHERE parent_object_id IN (
    SELECT object_id FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo')
);
GO

SELECT fk.name AS ForeignKeyName,
       OBJECT_NAME(fk.parent_object_id) AS ChildTable,
       COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS ChildColumn,
       OBJECT_NAME(fk.referenced_object_id) AS ParentTable,
       COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ParentColumn
FROM sys.foreign_keys AS fk
INNER JOIN sys.foreign_key_columns AS fkc ON fkc.constraint_object_id = fk.object_id
ORDER BY ChildTable, ForeignKeyName;
GO

/* This project has one normal account type; no admin/role/guest tables are expected. */
SELECT TABLE_NAME AS UnexpectedRoleOrAdminTable
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_TYPE = N'BASE TABLE'
  AND (TABLE_NAME LIKE N'%ROLE%' OR TABLE_NAME LIKE N'%ADMIN%' OR TABLE_NAME LIKE N'%GUEST%');
GO

SELECT goal_id, goal_name FROM dbo.GOAL ORDER BY goal_id;
SELECT diet_style_id, diet_name FROM dbo.DIET_STYLE ORDER BY diet_style_id;
SELECT exercise_type_id, type_name FROM dbo.EXERCISE_TYPE ORDER BY exercise_type_id;
GO

-- Expected structure: 25 application tables and 26 foreign keys after email-verification support.
-- Verify the email-verification control and its expiry/attempt fields.
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = N'EMAIL_VERIFICATION_CODE'
ORDER BY ORDINAL_POSITION;
GO
