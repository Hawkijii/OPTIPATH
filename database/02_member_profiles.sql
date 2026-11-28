USE OptipathDB;
GO
IF OBJECT_ID('dbo.MemberProfiles') IS NULL
CREATE TABLE dbo.MemberProfiles (
    UserId         UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_MemberProfiles PRIMARY KEY,
    DateOfBirth    DATE          NULL,
    Sex            VARCHAR(10)   NULL,
    HeightCm       DECIMAL(5,1)  NULL,
    WeightKg       DECIMAL(5,1)  NULL,
    ActivityLevel  VARCHAR(20)   NULL,   -- Sedentary, Light, Moderate, Active, VeryActive
    GoalType       VARCHAR(20)   NULL,   -- Lose, Maintain, Gain
    UpdatedAt      DATETIME2(0)  NULL,
    CONSTRAINT FK_MemberProfiles_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE
);
GO
