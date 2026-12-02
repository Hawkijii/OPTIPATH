/*
  OPTIONAL deployment/DBMS security template.
  Run only after a SQL Server login named optipath_app_login has been created securely.
  Do not place a real password in this file or commit a login-creation command with secrets.
*/
USE [OptiPathDb];
GO

IF USER_ID(N'optipath_app') IS NULL
    CREATE USER [optipath_app] FOR LOGIN [optipath_app_login];
GO

/* Application uses EF Core for SELECT/INSERT/UPDATE/DELETE, not DDL or sysadmin rights. */
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::[dbo] TO [optipath_app];
GO

/* Do not grant db_owner, db_ddladmin, sysadmin, CONTROL DATABASE, or server roles. */
