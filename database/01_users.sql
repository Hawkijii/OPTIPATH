USE OptipathDB;
GO
IF OBJECT_ID('dbo.Users') IS NULL
CREATE TABLE dbo.Users (
    UserId        UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Users PRIMARY KEY DEFAULT NEWID(),
    FirstName     NVARCHAR(60)  NOT NULL,
    LastName      NVARCHAR(60)  NOT NULL,
    Email         NVARCHAR(256) NOT NULL CONSTRAINT UQ_Users_Email UNIQUE,
    PasswordHash  NVARCHAR(500) NOT NULL,   -- hash only, produced by the API
    Role          VARCHAR(20)   NOT NULL CONSTRAINT DF_Users_Role DEFAULT 'Member',
    IsActive      BIT           NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
    CreatedAt     DATETIME2(0)  NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt     DATETIME2(0)  NULL,
    CONSTRAINT CK_Users_Role CHECK (Role IN ('Member','NutritionCoach','Administrator'))
);
GO
