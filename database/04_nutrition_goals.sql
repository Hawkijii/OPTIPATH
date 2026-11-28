USE OptipathDB;
GO
IF OBJECT_ID('dbo.NutritionGoals') IS NULL
CREATE TABLE dbo.NutritionGoals (
    GoalId         INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_NutritionGoals PRIMARY KEY,
    UserId         UNIQUEIDENTIFIER NOT NULL,
    Calories       INT           NOT NULL,
    ProteinG       DECIMAL(6,1)  NOT NULL,
    CarbsG         DECIMAL(6,1)  NOT NULL,
    FatG           DECIMAL(6,1)  NOT NULL,
    EffectiveFrom  DATE          NOT NULL CONSTRAINT DF_NutritionGoals_From DEFAULT CAST(SYSUTCDATETIME() AS DATE),
    CreatedAt      DATETIME2(0)  NOT NULL CONSTRAINT DF_NutritionGoals_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_NutritionGoals_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
    CONSTRAINT CK_NutritionGoals_Positive CHECK (Calories > 0 AND ProteinG >= 0 AND CarbsG >= 0 AND FatG >= 0)
);
GO
