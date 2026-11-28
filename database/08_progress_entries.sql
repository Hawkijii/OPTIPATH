USE OptipathDB;
GO
IF OBJECT_ID('dbo.ProgressEntries') IS NULL
CREATE TABLE dbo.ProgressEntries (
    ProgressEntryId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ProgressEntries PRIMARY KEY,
    UserId          UNIQUEIDENTIFIER NOT NULL,
    RecordedOn      DATE          NOT NULL,
    WeightKg        DECIMAL(5,1)  NULL,
    BodyFatPercent  DECIMAL(4,1)  NULL,
    Notes           NVARCHAR(300) NULL,
    CreatedAt       DATETIME2(0)  NOT NULL CONSTRAINT DF_Progress_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_ProgressEntries_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE
);
GO
