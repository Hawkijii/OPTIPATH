USE OptipathDB;
GO
-- No foreign key on purpose: audit history must survive user deletion.
IF OBJECT_ID('dbo.AuditEvents') IS NULL
CREATE TABLE dbo.AuditEvents (
    AuditEventId  BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AuditEvents PRIMARY KEY,
    UserId        UNIQUEIDENTIFIER NULL,
    Action        VARCHAR(40)   NOT NULL,   -- MealCreated, MealUpdated, MealDeleted, LoginFailed ...
    EntityType    VARCHAR(40)   NULL,
    EntityId      VARCHAR(64)   NULL,
    Details       NVARCHAR(MAX) NULL,
    CreatedAt     DATETIME2(0)  NOT NULL CONSTRAINT DF_Audit_CreatedAt DEFAULT SYSUTCDATETIME()
);
GO
