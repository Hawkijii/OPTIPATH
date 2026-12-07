/*
  Add idempotency keys and allow an optional water reminder.
  Existing notifications and reminder rows are preserved.
*/
USE [OptiPathDb];
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.NOTIFICATION', N'U') IS NULL
        THROW 51000, 'Required table dbo.NOTIFICATION does not exist. Apply the base database schema first.', 1;

    IF COL_LENGTH(N'dbo.NOTIFICATION', N'event_key') IS NULL
        ALTER TABLE dbo.NOTIFICATION ADD event_key NVARCHAR(120) NULL;
    ELSE IF NOT EXISTS (
        SELECT 1
        FROM sys.columns AS c
        INNER JOIN sys.types AS t ON c.user_type_id = t.user_type_id
        WHERE c.object_id = OBJECT_ID(N'dbo.NOTIFICATION')
          AND c.name = N'event_key'
          AND t.name = N'nvarchar'
          AND c.max_length = 240
          AND c.is_nullable = 1
    )
        THROW 51001, 'dbo.NOTIFICATION.event_key exists but does not match the expected nullable NVARCHAR(120) definition.', 1;

    IF EXISTS (
        SELECT 1
        FROM sys.indexes AS i
        WHERE i.object_id = OBJECT_ID(N'dbo.NOTIFICATION')
          AND i.name = N'uq_notification_user_event_key'
          AND (
              i.is_unique = 0
              OR i.filter_definition IS NULL
              OR i.filter_definition NOT LIKE N'%event_key%IS NOT NULL%'
              OR NOT EXISTS (
                  SELECT 1 FROM sys.index_columns AS ic
                  INNER JOIN sys.columns AS c
                      ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                  WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id
                    AND ic.key_ordinal = 1 AND c.name = N'user_id'
              )
              OR NOT EXISTS (
                  SELECT 1 FROM sys.index_columns AS ic
                  INNER JOIN sys.columns AS c
                      ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                  WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id
                    AND ic.key_ordinal = 2 AND c.name = N'event_key'
              )
          )
    )
        THROW 51003, 'Index uq_notification_user_event_key exists but does not match the expected unique per-user filtered definition.', 1;

    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.NOTIFICATION')
          AND name = N'uq_notification_user_event_key'
    )
        EXEC(N'CREATE UNIQUE INDEX uq_notification_user_event_key
            ON dbo.NOTIFICATION(user_id, event_key)
            WHERE event_key IS NOT NULL;');

    IF OBJECT_ID(N'dbo.REMINDER', N'U') IS NULL
        THROW 51002, 'Required table dbo.REMINDER does not exist. Apply the base database schema first.', 1;

    IF EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID(N'dbo.REMINDER')
          AND name = N'ck_reminder_category'
          AND definition NOT LIKE N'%Water%'
    )
        ALTER TABLE dbo.REMINDER DROP CONSTRAINT ck_reminder_category;

    IF NOT EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID(N'dbo.REMINDER')
          AND name = N'ck_reminder_category'
    )
        ALTER TABLE dbo.REMINDER WITH CHECK ADD CONSTRAINT ck_reminder_category
            CHECK (reminder_category IN (N'Meal', N'Activity', N'Calorie alert', N'Water'));

    UPDATE dbo.REMINDER
    SET reminder_time = CASE reminder_name
        WHEN N'breakfast' THEN CONVERT(TIME(0), '08:00')
        WHEN N'lunch' THEN CONVERT(TIME(0), '12:00')
        WHEN N'dinner' THEN CONVERT(TIME(0), '19:00')
        WHEN N'activity' THEN CONVERT(TIME(0), '17:00')
        ELSE reminder_time
    END
    WHERE reminder_time IS NULL
      AND reminder_name IN (N'breakfast', N'lunch', N'dinner', N'activity');

    UPDATE dbo.REMINDER
    SET interval_minutes = COALESCE(interval_minutes, 120),
        window_start = COALESCE(window_start, CONVERT(TIME(0), '09:00')),
        window_end = COALESCE(window_end, CONVERT(TIME(0), '17:00'))
    WHERE reminder_name = N'movement';

    UPDATE dbo.REMINDER
    SET reminder_category = N'Water',
        interval_minutes = COALESCE(interval_minutes, 180),
        window_start = COALESCE(window_start, CONVERT(TIME(0), '10:00')),
        window_end = COALESCE(window_end, CONVERT(TIME(0), '20:00'))
    WHERE reminder_name = N'water';

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

SELECT N'NOTIFICATION.event_key' AS SchemaItem, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = N'NOTIFICATION' AND COLUMN_NAME = N'event_key';
SELECT name, is_unique, filter_definition
FROM sys.indexes
WHERE object_id = OBJECT_ID(N'dbo.NOTIFICATION') AND name = N'uq_notification_user_event_key';
GO
