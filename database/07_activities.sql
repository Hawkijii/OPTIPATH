USE OptipathDB;
GO
IF OBJECT_ID('dbo.Activities') IS NULL
CREATE TABLE dbo.Activities (
    ActivityId      UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Activities PRIMARY KEY DEFAULT NEWID(),
    UserId          UNIQUEIDENTIFIER NOT NULL,
    ActivityName    NVARCHAR(100) NOT NULL,
    DurationMinutes INT           NOT NULL,
    CaloriesBurned  INT           NULL,
    PerformedAt     DATETIME2(0)  NOT NULL,
    CreatedAt       DATETIME2(0)  NOT NULL CONSTRAINT DF_Activities_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Activities_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
    CONSTRAINT CK_Activities_Duration CHECK (DurationMinutes > 0)
);
GO
