USE OptipathDB;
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
    ServingUnit       VARCHAR(20)   NOT NULL,
    Calories          DECIMAL(8,2)  NOT NULL,
    ProteinG          DECIMAL(8,2)  NOT NULL CONSTRAINT DF_MEI_Protein DEFAULT 0,
    CarbsG            DECIMAL(8,2)  NOT NULL CONSTRAINT DF_MEI_Carbs DEFAULT 0,
    FatG              DECIMAL(8,2)  NOT NULL CONSTRAINT DF_MEI_Fat DEFAULT 0,
    FiberG            DECIMAL(8,2)  NULL,
    SugarG            DECIMAL(8,2)  NULL,
    SodiumMg          DECIMAL(8,2)  NULL,
    ProviderSnapshot  NVARCHAR(MAX) NULL,              -- raw provider values when saved
    CONSTRAINT FK_MealEntryItems_Entries FOREIGN KEY (MealEntryId) REFERENCES dbo.MealEntries(MealEntryId) ON DELETE CASCADE,
    CONSTRAINT CK_MealEntryItems_Source CHECK (Source IN ('USDA','OpenFoodFacts','Manual')),
    CONSTRAINT CK_MealEntryItems_Positive CHECK (ServingQty > 0 AND Calories >= 0),
    CONSTRAINT CK_MealEntryItems_Json CHECK (ProviderSnapshot IS NULL OR ISJSON(ProviderSnapshot) = 1)
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_MealEntryItems_Entry')
    CREATE INDEX IX_MealEntryItems_Entry ON dbo.MealEntryItems (MealEntryId);
GO
