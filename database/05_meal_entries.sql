USE OptipathDB;
GO
IF OBJECT_ID('dbo.MealEntries') IS NULL
CREATE TABLE dbo.MealEntries (
    MealEntryId    UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_MealEntries PRIMARY KEY DEFAULT NEWID(),
    UserId         UNIQUEIDENTIFIER NOT NULL,
    MealType       VARCHAR(10)   NOT NULL,
    EatenAt        DATETIME2(0)  NOT NULL,
    Notes          NVARCHAR(500) NULL,
    CreatedAt      DATETIME2(0)  NOT NULL CONSTRAINT DF_MealEntries_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt      DATETIME2(0)  NULL,
    CONSTRAINT FK_MealEntries_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
    CONSTRAINT CK_MealEntries_Type CHECK (MealType IN ('Breakfast','Lunch','Dinner','Snack'))
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_MealEntries_User_EatenAt')
    CREATE INDEX IX_MealEntries_User_EatenAt ON dbo.MealEntries (UserId, EatenAt DESC);
GO
