/* =====================================================================
   OptiPath - schema (SQL Server)
   Run in SSMS while connected as ADMIN (Windows Authentication).
   Safe to re-run: every object is created only if it does not exist.
   DUMMY DATA ONLY - never import real student/member records.
   ===================================================================== */

USE OptipathDB;
GO

/* ---------- Users and roles ---------- */
IF OBJECT_ID('dbo.Users') IS NULL
CREATE TABLE dbo.Users (
    UserId        UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Users PRIMARY KEY DEFAULT NEWID(),
    FirstName     NVARCHAR(60)  NOT NULL,
    LastName      NVARCHAR(60)  NOT NULL,
    Email         NVARCHAR(256) NOT NULL CONSTRAINT UQ_Users_Email UNIQUE,
    PasswordHash  NVARCHAR(500) NOT NULL,   -- hash only, produced by the API. Never plain text.
    Role          VARCHAR(20)   NOT NULL CONSTRAINT DF_Users_Role DEFAULT 'Member',
    IsActive      BIT           NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
    CreatedAt     DATETIME2(0)  NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt     DATETIME2(0)  NULL,
    CONSTRAINT CK_Users_Role CHECK (Role IN ('Member','NutritionCoach','Administrator'))
);
GO

/* ---------- Member profile and preferences (1 row per user) ---------- */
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

IF OBJECT_ID('dbo.UserPreferences') IS NULL
CREATE TABLE dbo.UserPreferences (
    UserId         UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_UserPreferences PRIMARY KEY,
    PreferencesJson NVARCHAR(MAX) NULL,  -- notification and display settings from the Settings page
    UpdatedAt      DATETIME2(0)  NULL,
    CONSTRAINT FK_UserPreferences_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
    CONSTRAINT CK_UserPreferences_Json CHECK (PreferencesJson IS NULL OR ISJSON(PreferencesJson) = 1)
);
GO

/* ---------- Nutrition goals ---------- */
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

/* ---------- Meals: one entry (a meal) has many items (foods) ---------- */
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

IF OBJECT_ID('dbo.MealEntryItems') IS NULL
CREATE TABLE dbo.MealEntryItems (
    MealEntryItemId   BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_MealEntryItems PRIMARY KEY,
    MealEntryId       UNIQUEIDENTIFIER NOT NULL,
    Source            VARCHAR(20)   NOT NULL,          -- USDA, OpenFoodFacts, Manual
    ProviderFoodId    VARCHAR(64)   NULL,              -- USDA fdcId or barcode
    FoodName          NVARCHAR(200) NOT NULL,
    Brand             NVARCHAR(120) NULL,
    ServingQty        DECIMAL(8,2)  NOT NULL,
    ServingUnit       VARCHAR(20)   NOT NULL,          -- g, ml, cup, piece ...
    Calories          DECIMAL(8,2)  NOT NULL,
    ProteinG          DECIMAL(8,2)  NOT NULL CONSTRAINT DF_MEI_Protein DEFAULT 0,
    CarbsG            DECIMAL(8,2)  NOT NULL CONSTRAINT DF_MEI_Carbs DEFAULT 0,
    FatG              DECIMAL(8,2)  NOT NULL CONSTRAINT DF_MEI_Fat DEFAULT 0,
    FiberG            DECIMAL(8,2)  NULL,
    SugarG            DECIMAL(8,2)  NULL,
    SodiumMg          DECIMAL(8,2)  NULL,
    ProviderSnapshot  NVARCHAR(MAX) NULL,              -- raw provider values at time of saving
    CONSTRAINT FK_MealEntryItems_Entries FOREIGN KEY (MealEntryId) REFERENCES dbo.MealEntries(MealEntryId) ON DELETE CASCADE,
    CONSTRAINT CK_MealEntryItems_Source CHECK (Source IN ('USDA','OpenFoodFacts','Manual')),
    CONSTRAINT CK_MealEntryItems_Positive CHECK (ServingQty > 0 AND Calories >= 0),
    CONSTRAINT CK_MealEntryItems_Json CHECK (ProviderSnapshot IS NULL OR ISJSON(ProviderSnapshot) = 1)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_MealEntryItems_Entry')
    CREATE INDEX IX_MealEntryItems_Entry ON dbo.MealEntryItems (MealEntryId);
GO

/* ---------- Activities and progress ---------- */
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

/* ---------- Notifications ---------- */
IF OBJECT_ID('dbo.Notifications') IS NULL
CREATE TABLE dbo.Notifications (
    NotificationId  INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Notifications PRIMARY KEY,
    UserId          UNIQUEIDENTIFIER NOT NULL,
    Title           NVARCHAR(120) NOT NULL,
    Message         NVARCHAR(500) NOT NULL,
    IsRead          BIT           NOT NULL CONSTRAINT DF_Notifications_IsRead DEFAULT 0,
    CreatedAt       DATETIME2(0)  NOT NULL CONSTRAINT DF_Notifications_CreatedAt DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Notifications_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE
);
GO

/* ---------- Audit log (no FK so history survives user deletion) ---------- */
IF OBJECT_ID('dbo.AuditEvents') IS NULL
CREATE TABLE dbo.AuditEvents (
    AuditEventId  BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AuditEvents PRIMARY KEY,
    UserId        UNIQUEIDENTIFIER NULL,
    Action        VARCHAR(40)   NOT NULL,   -- e.g. MealCreated, MealUpdated, MealDeleted, LoginFailed
    EntityType    VARCHAR(40)   NULL,
    EntityId      VARCHAR(64)   NULL,
    Details       NVARCHAR(MAX) NULL,
    CreatedAt     DATETIME2(0)  NOT NULL CONSTRAINT DF_Audit_CreatedAt DEFAULT SYSUTCDATETIME()
);
GO

/* ---------- App login permissions ----------
   optipath_app can read/write rows but cannot change the schema.
   Re-run safely: errors if the user already exists are harmless. */
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'optipath_app')
    CREATE USER optipath_app FOR LOGIN optipath_app;
GO
ALTER ROLE db_datareader ADD MEMBER optipath_app;
ALTER ROLE db_datawriter ADD MEMBER optipath_app;
GO

/* Quick check */
SELECT name AS TableName FROM sys.tables ORDER BY name;
