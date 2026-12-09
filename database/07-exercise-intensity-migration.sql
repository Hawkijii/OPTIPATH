/*
  OptiPath exercise intensity migration
  Adds the reference snapshot fields required by intensity-aware exercise estimates.
  Safe to execute more than once. Existing exercise rows remain unchanged.
*/
IF OBJECT_ID(N'dbo.EXERCISE_LOG', N'U') IS NULL
    THROW 51007, 'EXERCISE_LOG table does not exist. Run the base database schema first.', 1;
GO

IF COL_LENGTH(N'dbo.EXERCISE_LOG', N'intensity_level') IS NULL
    ALTER TABLE dbo.EXERCISE_LOG ADD intensity_level NVARCHAR(20) NULL;
GO

IF COL_LENGTH(N'dbo.EXERCISE_LOG', N'met_value') IS NULL
    ALTER TABLE dbo.EXERCISE_LOG ADD met_value DECIMAL(4,1) NULL;
GO

IF COL_LENGTH(N'dbo.EXERCISE_LOG', N'custom_activity_name') IS NULL
    ALTER TABLE dbo.EXERCISE_LOG ADD custom_activity_name NVARCHAR(80) NULL;
GO

SELECT
    COL_LENGTH(N'dbo.EXERCISE_LOG', N'intensity_level') AS intensity_level_bytes,
    COL_LENGTH(N'dbo.EXERCISE_LOG', N'met_value') AS met_value_bytes,
    COL_LENGTH(N'dbo.EXERCISE_LOG', N'custom_activity_name') AS custom_activity_name_bytes;
GO
