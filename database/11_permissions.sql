USE OptipathDB;
GO
-- optipath_app can read/write rows but cannot change the schema.
-- The login must already exist (see the login-creation script).
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'optipath_app')
    CREATE USER optipath_app FOR LOGIN optipath_app;
GO
ALTER ROLE db_datareader ADD MEMBER optipath_app;
ALTER ROLE db_datawriter ADD MEMBER optipath_app;
GO
SELECT name AS TableName FROM sys.tables ORDER BY name;
