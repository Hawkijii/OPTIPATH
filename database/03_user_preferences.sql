USE OptipathDB;
GO
IF OBJECT_ID('dbo.UserPreferences') IS NULL
CREATE TABLE dbo.UserPreferences (
    UserId          UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_UserPreferences PRIMARY KEY,
    PreferencesJson NVARCHAR(MAX) NULL,   -- notification and display settings
    UpdatedAt       DATETIME2(0)  NULL,
    CONSTRAINT FK_UserPreferences_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
    CONSTRAINT CK_UserPreferences_Json CHECK (PreferencesJson IS NULL OR ISJSON(PreferencesJson) = 1)
);
GO
