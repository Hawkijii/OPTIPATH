/*
  Retire the obsolete FEEDBACK table.
  This permanently deletes its rows. Safe to rerun after the table is removed.
*/
IF DB_NAME() NOT IN (N'OptiPathDb', N'OptiPathDb_RestoreTest')
    THROW 51015, 'Run this migration only against OptiPathDb or OptiPathDb_RestoreTest.', 1;
GO

IF OBJECT_ID(N'dbo.FEEDBACK', N'U') IS NOT NULL
    DROP TABLE dbo.FEEDBACK;
GO

SELECT OBJECT_ID(N'dbo.FEEDBACK', N'U') AS FeedbackTableObjectId;
GO
