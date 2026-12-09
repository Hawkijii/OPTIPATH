/*
  OptiPath database for Microsoft SQL Server 2019+
  Converted from the group's 24-table MySQL draft.
  Safe for a new/local database: creates missing database/tables; does not drop data.

  Important improvements included:
  - One email/password account method; no Guest or Admin account type.
  - Password reset verification codes and reset tokens are stored as hashes.
  - Notifications have read state.
  - Meal items retain nutrition snapshots so old diary entries do not change when FOOD changes.
  - Streak tracks current, longest, and last qualifying day.
*/

IF DB_ID(N'OptiPathDb') IS NULL
BEGIN
    CREATE DATABASE [OptiPathDb];
END;
GO
USE [OptiPathDb];
GO

IF OBJECT_ID(N'dbo.GOAL', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GOAL (
        goal_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_goal PRIMARY KEY,
        goal_name NVARCHAR(30) NOT NULL,
        goal_description NVARCHAR(100) NULL
    );
END;
GO

IF OBJECT_ID(N'dbo.DIET_STYLE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DIET_STYLE (
        diet_style_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_diet_style PRIMARY KEY,
        diet_name NVARCHAR(30) NOT NULL CONSTRAINT uq_diet_style_name UNIQUE
    );
END;
GO

IF OBJECT_ID(N'dbo.EXERCISE_TYPE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.EXERCISE_TYPE (
        exercise_type_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_exercise_type PRIMARY KEY,
        type_name NVARCHAR(40) NOT NULL CONSTRAINT uq_exercise_type_name UNIQUE
    );
END;
GO

IF OBJECT_ID(N'dbo.USER_ACCOUNT', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.USER_ACCOUNT (
        user_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_user_account PRIMARY KEY,
        email NVARCHAR(255) NOT NULL,
        password_hash NVARCHAR(255) NOT NULL,
        auth_provider NVARCHAR(20) NOT NULL CONSTRAINT df_user_account_auth_provider DEFAULT N'Email',
        terms_accepted BIT NOT NULL CONSTRAINT df_user_account_terms DEFAULT 0,
        email_verified BIT NOT NULL CONSTRAINT df_user_account_email_verified DEFAULT 0,
        is_active BIT NOT NULL CONSTRAINT df_user_account_is_active DEFAULT 1,
        token_version INT NOT NULL CONSTRAINT df_user_account_token_version DEFAULT 1,
        created_at DATETIME2(0) NOT NULL CONSTRAINT df_user_account_created DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(0) NULL,
        CONSTRAINT uq_user_account_email UNIQUE (email),
        CONSTRAINT ck_user_account_auth_provider CHECK (auth_provider = N'Email')
    );
END;
GO

IF OBJECT_ID(N'dbo.FOOD', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.FOOD (
        food_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_food PRIMARY KEY,
        food_name NVARCHAR(120) NOT NULL,
        food_category NVARCHAR(40) NULL,
        serving_weight_g DECIMAL(7,2) NOT NULL,
        calories_kcal DECIMAL(8,2) NOT NULL,
        protein_g DECIMAL(7,2) NOT NULL,
        carbs_g DECIMAL(7,2) NOT NULL,
        fat_g DECIMAL(7,2) NOT NULL,
        data_source NVARCHAR(30) NOT NULL CONSTRAINT df_food_source DEFAULT N'Manual',
        external_food_id NVARCHAR(100) NULL,
        barcode NVARCHAR(30) NULL,
        brand NVARCHAR(100) NULL,
        created_at DATETIME2(0) NOT NULL CONSTRAINT df_food_created DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(0) NULL,
        CONSTRAINT ck_food_serving_weight CHECK (serving_weight_g > 0),
        CONSTRAINT ck_food_nutrients CHECK (calories_kcal >= 0 AND protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0),
        CONSTRAINT ck_food_data_source CHECK (data_source IN (N'Manual', N'Demo', N'AI Estimate', N'PhilFCT', N'User entry'))
    );
    CREATE UNIQUE INDEX uq_food_source_external_id ON dbo.FOOD(data_source, external_food_id)
        WHERE external_food_id IS NOT NULL;
    CREATE INDEX ix_food_name ON dbo.FOOD(food_name);
    CREATE INDEX ix_food_barcode ON dbo.FOOD(barcode) WHERE barcode IS NOT NULL;
END;
GO

IF OBJECT_ID(N'dbo.USER_PROFILE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.USER_PROFILE (
        profile_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_user_profile PRIMARY KEY,
        user_id INT NOT NULL,
        goal_id INT NOT NULL,
        full_name NVARCHAR(120) NOT NULL,
        age INT NOT NULL,
        sex NVARCHAR(10) NOT NULL,
        height_cm DECIMAL(5,1) NOT NULL,
        activity_level NVARCHAR(20) NOT NULL,
        bmi DECIMAL(5,2) NULL,
        tdee_kcal INT NULL,
        allergies_restrictions NVARCHAR(MAX) NULL,
        profile_photo NVARCHAR(500) NULL,
        created_at DATETIME2(0) NOT NULL CONSTRAINT df_user_profile_created DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(0) NULL,
        CONSTRAINT uq_user_profile_user_id UNIQUE (user_id),
        CONSTRAINT fk_user_profile_user_id FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT fk_user_profile_goal_id FOREIGN KEY (goal_id) REFERENCES dbo.GOAL(goal_id) ON DELETE NO ACTION,
        CONSTRAINT ck_user_profile_age CHECK (age BETWEEN 13 AND 120),
        CONSTRAINT ck_user_profile_sex CHECK (sex IN (N'Male', N'Female', N'Other')),
        CONSTRAINT ck_user_profile_height CHECK (height_cm > 0)
    );
END;
GO

IF OBJECT_ID(N'dbo.USER_DIET_PREFERENCE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.USER_DIET_PREFERENCE (
        profile_id INT NOT NULL,
        diet_style_id INT NOT NULL,
        CONSTRAINT pk_user_diet_preference PRIMARY KEY (profile_id, diet_style_id),
        CONSTRAINT fk_user_diet_preference_profile FOREIGN KEY (profile_id) REFERENCES dbo.USER_PROFILE(profile_id) ON DELETE CASCADE,
        CONSTRAINT fk_user_diet_preference_diet FOREIGN KEY (diet_style_id) REFERENCES dbo.DIET_STYLE(diet_style_id) ON DELETE NO ACTION
    );
END;
GO

IF OBJECT_ID(N'dbo.NUTRITION_TARGET', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.NUTRITION_TARGET (
        target_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_nutrition_target PRIMARY KEY,
        user_id INT NOT NULL,
        daily_calorie_target_kcal INT NOT NULL CONSTRAINT df_target_calories DEFAULT 0,
        protein_target_g INT NOT NULL CONSTRAINT df_target_protein DEFAULT 0,
        carbs_target_g INT NOT NULL CONSTRAINT df_target_carbs DEFAULT 0,
        fat_target_g INT NOT NULL CONSTRAINT df_target_fat DEFAULT 0,
        updated_at DATETIME2(0) NOT NULL CONSTRAINT df_target_updated DEFAULT SYSUTCDATETIME(),
        CONSTRAINT uq_nutrition_target_user_id UNIQUE (user_id),
        CONSTRAINT fk_nutrition_target_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_nutrition_target_nonnegative CHECK (daily_calorie_target_kcal >= 0 AND protein_target_g >= 0 AND carbs_target_g >= 0 AND fat_target_g >= 0)
    );
END;
GO

IF OBJECT_ID(N'dbo.USER_SETTINGS', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.USER_SETTINGS (
        settings_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_user_settings PRIMARY KEY,
        user_id INT NOT NULL,
        energy_unit NVARCHAR(5) NOT NULL CONSTRAINT df_settings_energy DEFAULT N'kcal',
        weight_unit NVARCHAR(5) NOT NULL CONSTRAINT df_settings_weight DEFAULT N'kg',
        height_unit NVARCHAR(6) NOT NULL CONSTRAINT df_settings_height DEFAULT N'cm',
        appearance_mode NVARCHAR(10) NOT NULL CONSTRAINT df_settings_appearance DEFAULT N'Light',
        text_size NVARCHAR(10) NOT NULL CONSTRAINT df_settings_text_size DEFAULT N'Default',
        higher_contrast BIT NOT NULL CONSTRAINT df_settings_contrast DEFAULT 0,
        reduced_motion BIT NOT NULL CONSTRAINT df_settings_motion DEFAULT 0,
        show_email_on_profile BIT NOT NULL CONSTRAINT df_settings_show_email DEFAULT 1,
        include_metrics_in_export BIT NOT NULL CONSTRAINT df_settings_export DEFAULT 0,
        updated_at DATETIME2(0) NOT NULL CONSTRAINT df_settings_updated DEFAULT SYSUTCDATETIME(),
        CONSTRAINT uq_user_settings_user_id UNIQUE (user_id),
        CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_settings_energy CHECK (energy_unit IN (N'kcal', N'kJ')),
        CONSTRAINT ck_settings_weight CHECK (weight_unit IN (N'kg', N'lb')),
        CONSTRAINT ck_settings_height CHECK (height_unit IN (N'cm', N'ft/in')),
        CONSTRAINT ck_settings_appearance CHECK (appearance_mode IN (N'Light', N'Dark', N'System')),
        CONSTRAINT ck_settings_text_size CHECK (text_size IN (N'Default', N'Large', N'Larger'))
    );
END;
GO

IF OBJECT_ID(N'dbo.REMINDER', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.REMINDER (
        reminder_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_reminder PRIMARY KEY,
        user_id INT NOT NULL,
        reminder_category NVARCHAR(20) NOT NULL,
        reminder_name NVARCHAR(40) NOT NULL,
        reminder_time TIME(0) NULL,
        interval_minutes INT NULL,
        window_start TIME(0) NULL,
        window_end TIME(0) NULL,
        is_enabled BIT NOT NULL CONSTRAINT df_reminder_enabled DEFAULT 1,
        CONSTRAINT fk_reminder_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_reminder_category CHECK (reminder_category IN (N'Meal', N'Activity', N'Calorie alert', N'Water')),
        CONSTRAINT ck_reminder_interval CHECK (interval_minutes IS NULL OR interval_minutes > 0)
    );
    CREATE INDEX ix_reminder_user_enabled ON dbo.REMINDER(user_id, is_enabled);
END;
GO

IF OBJECT_ID(N'dbo.NOTIFICATION', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.NOTIFICATION (
        notification_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_notification PRIMARY KEY,
        user_id INT NOT NULL,
        notification_type NVARCHAR(20) NOT NULL,
        title NVARCHAR(150) NOT NULL,
        message NVARCHAR(MAX) NOT NULL,
        sent_at DATETIME2(0) NOT NULL CONSTRAINT df_notification_sent DEFAULT SYSUTCDATETIME(),
        is_read BIT NOT NULL CONSTRAINT df_notification_read DEFAULT 0,
        read_at DATETIME2(0) NULL,
        event_key NVARCHAR(120) NULL,
        CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_notification_type CHECK (notification_type IN (N'Alert', N'Reminder', N'Streak', N'Water', N'Rest Day'))
    );
    CREATE INDEX ix_notification_user_sent ON dbo.NOTIFICATION(user_id, sent_at DESC);
END;
GO

IF OBJECT_ID(N'dbo.NOTIFICATION', N'U') IS NOT NULL AND COL_LENGTH(N'dbo.NOTIFICATION', N'event_key') IS NULL
    ALTER TABLE dbo.NOTIFICATION ADD event_key NVARCHAR(120) NULL;
GO

IF OBJECT_ID(N'dbo.NOTIFICATION', N'U') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.NOTIFICATION') AND name = N'uq_notification_user_event_key'
)
    CREATE UNIQUE INDEX uq_notification_user_event_key
        ON dbo.NOTIFICATION(user_id, event_key)
        WHERE event_key IS NOT NULL;
GO

IF OBJECT_ID(N'dbo.PASSWORD_RESET_CODE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PASSWORD_RESET_CODE (
        reset_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_password_reset_code PRIMARY KEY,
        user_id INT NOT NULL,
        verification_code_hash NVARCHAR(100) NOT NULL,
        reset_token_hash CHAR(64) NULL,
        expires_at DATETIME2(0) NOT NULL,
        is_used BIT NOT NULL CONSTRAINT df_reset_used DEFAULT 0,
        attempts TINYINT NOT NULL CONSTRAINT df_reset_attempts DEFAULT 0,
        created_at DATETIME2(0) NOT NULL CONSTRAINT df_reset_created DEFAULT SYSUTCDATETIME(),
        verified_at DATETIME2(0) NULL,
        CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_password_reset_attempts CHECK (attempts <= 5),
        CONSTRAINT ck_password_reset_expiry CHECK (expires_at > created_at)
    );
    CREATE INDEX ix_password_reset_user_expiry ON dbo.PASSWORD_RESET_CODE(user_id, expires_at DESC);
END;
GO

IF OBJECT_ID(N'dbo.EMAIL_VERIFICATION_CODE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.EMAIL_VERIFICATION_CODE (
        email_verification_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_email_verification_code PRIMARY KEY,
        user_id INT NOT NULL,
        verification_code_hash NVARCHAR(100) NOT NULL,
        expires_at DATETIME2(0) NOT NULL,
        is_used BIT NOT NULL CONSTRAINT df_email_verification_used DEFAULT 0,
        attempts TINYINT NOT NULL CONSTRAINT df_email_verification_attempts DEFAULT 0,
        created_at DATETIME2(0) NOT NULL CONSTRAINT df_email_verification_created DEFAULT SYSUTCDATETIME(),
        CONSTRAINT fk_email_verification_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_email_verification_attempts CHECK (attempts <= 5),
        CONSTRAINT ck_email_verification_expiry CHECK (expires_at > created_at)
    );
    CREATE INDEX ix_email_verification_user_created ON dbo.EMAIL_VERIFICATION_CODE(user_id, created_at DESC);
END;
GO

IF OBJECT_ID(N'dbo.FEEDBACK', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.FEEDBACK (
        feedback_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_feedback PRIMARY KEY,
        user_id INT NOT NULL,
        topic NVARCHAR(60) NOT NULL,
        message NVARCHAR(MAX) NOT NULL,
        submitted_at DATETIME2(0) NOT NULL CONSTRAINT df_feedback_submitted DEFAULT SYSUTCDATETIME(),
        CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE
    );
END;
GO

IF OBJECT_ID(N'dbo.DATA_REQUEST', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DATA_REQUEST (
        request_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_data_request PRIMARY KEY,
        user_id INT NOT NULL,
        request_type NVARCHAR(20) NOT NULL,
        included_data NVARCHAR(255) NULL,
        request_status NVARCHAR(20) NOT NULL CONSTRAINT df_data_request_status DEFAULT N'Pending',
        requested_at DATETIME2(0) NOT NULL CONSTRAINT df_data_request_requested DEFAULT SYSUTCDATETIME(),
        CONSTRAINT fk_data_request_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_data_request_type CHECK (request_type IN (N'Export', N'Deletion')),
        CONSTRAINT ck_data_request_status CHECK (request_status IN (N'Pending', N'Processing', N'Completed', N'Rejected'))
    );
END;
GO

IF OBJECT_ID(N'dbo.MEAL_SCAN', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MEAL_SCAN (
        scan_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_meal_scan PRIMARY KEY,
        user_id INT NOT NULL,
        image_source NVARCHAR(10) NOT NULL,
        image_file NVARCHAR(500) NULL,
        scan_status NVARCHAR(20) NOT NULL,
        scanned_at DATETIME2(0) NOT NULL CONSTRAINT df_meal_scan_scanned DEFAULT SYSUTCDATETIME(),
        provider NVARCHAR(40) NULL,
        error_message NVARCHAR(500) NULL,
        CONSTRAINT fk_meal_scan_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_meal_scan_source CHECK (image_source IN (N'Upload', N'Camera')),
        CONSTRAINT ck_meal_scan_status CHECK (scan_status IN (N'Processing', N'Completed', N'Failed', N'Reviewed'))
    );
END;
GO

IF OBJECT_ID(N'dbo.MEAL_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MEAL_LOG (
        meal_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_meal_log PRIMARY KEY,
        user_id INT NOT NULL,
        scan_id INT NULL,
        meal_date DATE NOT NULL,
        meal_type NVARCHAR(10) NOT NULL,
        notes NVARCHAR(200) NULL,
        total_kcal DECIMAL(9,2) NOT NULL CONSTRAINT df_meal_total_kcal DEFAULT 0,
        total_protein_g DECIMAL(8,2) NOT NULL CONSTRAINT df_meal_total_protein DEFAULT 0,
        total_carbs_g DECIMAL(8,2) NOT NULL CONSTRAINT df_meal_total_carbs DEFAULT 0,
        total_fat_g DECIMAL(8,2) NOT NULL CONSTRAINT df_meal_total_fat DEFAULT 0,
        created_at DATETIME2(0) NOT NULL CONSTRAINT df_meal_created DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(0) NULL,
        CONSTRAINT fk_meal_log_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        /* NO ACTION avoids SQL Server multiple-cascade-path problems on account deletion. */
        CONSTRAINT fk_meal_log_scan FOREIGN KEY (scan_id) REFERENCES dbo.MEAL_SCAN(scan_id) ON DELETE NO ACTION,
        CONSTRAINT ck_meal_log_type CHECK (meal_type IN (N'Breakfast', N'Lunch', N'Dinner', N'Snacks'))
    );
    CREATE UNIQUE INDEX uq_meal_log_scan_id ON dbo.MEAL_LOG(scan_id) WHERE scan_id IS NOT NULL;
    CREATE INDEX ix_meal_log_user_date ON dbo.MEAL_LOG(user_id, meal_date DESC);
END;
GO

IF OBJECT_ID(N'dbo.MEAL_LOG', N'U') IS NOT NULL AND COL_LENGTH(N'dbo.MEAL_LOG', N'notes') IS NULL
    ALTER TABLE dbo.MEAL_LOG ADD notes NVARCHAR(200) NULL;
GO

IF OBJECT_ID(N'dbo.MEAL_LOG', N'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.MEAL_LOG') AND name = N'uq_meal_log_scan_id')
BEGIN
    CREATE UNIQUE INDEX uq_meal_log_scan_id ON dbo.MEAL_LOG(scan_id) WHERE scan_id IS NOT NULL;
END;
GO

IF OBJECT_ID(N'dbo.MEAL_ITEM', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MEAL_ITEM (
        meal_item_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_meal_item PRIMARY KEY,
        meal_id INT NOT NULL,
        food_id INT NOT NULL,
        quantity DECIMAL(6,2) NOT NULL CONSTRAINT df_meal_item_quantity DEFAULT 1,
        portion_g DECIMAL(8,2) NOT NULL,
        food_name_snapshot NVARCHAR(120) NOT NULL,
        serving_weight_g_snapshot DECIMAL(8,2) NOT NULL,
        calories_kcal_snapshot DECIMAL(9,2) NOT NULL,
        protein_g_snapshot DECIMAL(8,2) NOT NULL,
        carbs_g_snapshot DECIMAL(8,2) NOT NULL,
        fat_g_snapshot DECIMAL(8,2) NOT NULL,
        CONSTRAINT fk_meal_item_meal FOREIGN KEY (meal_id) REFERENCES dbo.MEAL_LOG(meal_id) ON DELETE CASCADE,
        CONSTRAINT fk_meal_item_food FOREIGN KEY (food_id) REFERENCES dbo.FOOD(food_id) ON DELETE NO ACTION,
        CONSTRAINT ck_meal_item_quantity CHECK (quantity > 0),
        CONSTRAINT ck_meal_item_portion CHECK (portion_g > 0)
    );
    CREATE INDEX ix_meal_item_meal ON dbo.MEAL_ITEM(meal_id);
END;
GO

IF OBJECT_ID(N'dbo.SCAN_DETECTED_FOOD', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SCAN_DETECTED_FOOD (
        detected_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_scan_detected_food PRIMARY KEY,
        scan_id INT NOT NULL,
        food_id INT NOT NULL,
        estimated_weight_g DECIMAL(8,2) NOT NULL,
        quantity DECIMAL(6,2) NOT NULL CONSTRAINT df_scan_detected_quantity DEFAULT 1,
        CONSTRAINT fk_scan_detected_food_scan FOREIGN KEY (scan_id) REFERENCES dbo.MEAL_SCAN(scan_id) ON DELETE CASCADE,
        CONSTRAINT fk_scan_detected_food_food FOREIGN KEY (food_id) REFERENCES dbo.FOOD(food_id) ON DELETE NO ACTION,
        CONSTRAINT ck_scan_detected_weight CHECK (estimated_weight_g > 0),
        CONSTRAINT ck_scan_detected_quantity CHECK (quantity > 0)
    );
END;
GO

IF OBJECT_ID(N'dbo.EXERCISE_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.EXERCISE_LOG (
        exercise_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_exercise_log PRIMARY KEY,
        user_id INT NOT NULL,
        log_date DATE NOT NULL,
        exercise_type_id INT NOT NULL,
        duration_min INT NOT NULL,
        estimated_kcal INT NULL,
        intensity_level NVARCHAR(20) NULL,
        met_value DECIMAL(4,1) NULL,
        custom_activity_name NVARCHAR(80) NULL,
        status NVARCHAR(15) NOT NULL CONSTRAINT df_exercise_status DEFAULT N'Completed',
        notes NVARCHAR(200) NULL,
        CONSTRAINT fk_exercise_log_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT fk_exercise_log_type FOREIGN KEY (exercise_type_id) REFERENCES dbo.EXERCISE_TYPE(exercise_type_id) ON DELETE NO ACTION,
        CONSTRAINT ck_exercise_duration CHECK (duration_min > 0),
        CONSTRAINT ck_exercise_status CHECK (status IN (N'Completed', N'Planned', N'Skipped'))
    );
    CREATE INDEX ix_exercise_log_user_date ON dbo.EXERCISE_LOG(user_id, log_date DESC);
END;
GO

IF OBJECT_ID(N'dbo.DAILY_LIFESTYLE_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DAILY_LIFESTYLE_LOG (
        lifestyle_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_daily_lifestyle_log PRIMARY KEY,
        user_id INT NOT NULL,
        log_date DATE NOT NULL,
        steps INT NULL,
        step_goal INT NULL,
        active_time_min INT NULL,
        movement_breaks_done INT NULL,
        movement_break_goal INT NULL,
        hydration_glasses INT NULL,
        hydration_goal_glasses INT NULL,
        glass_size_ml INT NULL,
        sleep_hours DECIMAL(4,1) NULL,
        sleep_goal_hours DECIMAL(4,1) NULL,
        CONSTRAINT uq_daily_lifestyle_log_period UNIQUE (user_id, log_date),
        CONSTRAINT fk_daily_lifestyle_log_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_daily_lifestyle_nonnegative CHECK (
          (steps IS NULL OR steps >= 0) AND (step_goal IS NULL OR step_goal >= 0) AND
          (active_time_min IS NULL OR active_time_min >= 0) AND
          (movement_breaks_done IS NULL OR movement_breaks_done >= 0) AND
          (movement_break_goal IS NULL OR movement_break_goal >= 0) AND
          (hydration_glasses IS NULL OR hydration_glasses >= 0) AND
          (hydration_goal_glasses IS NULL OR hydration_goal_glasses >= 0) AND
          (glass_size_ml IS NULL OR glass_size_ml > 0) AND
          (sleep_hours IS NULL OR sleep_hours >= 0) AND (sleep_goal_hours IS NULL OR sleep_goal_hours >= 0)
        )
    );
END;
GO

IF OBJECT_ID(N'dbo.WEIGHT_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.WEIGHT_LOG (
        weight_log_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_weight_log PRIMARY KEY,
        user_id INT NOT NULL,
        log_date DATE NOT NULL,
        weight_kg DECIMAL(6,2) NOT NULL,
        CONSTRAINT fk_weight_log_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_weight_log_weight CHECK (weight_kg > 0)
    );
    CREATE INDEX ix_weight_log_user_date ON dbo.WEIGHT_LOG(user_id, log_date DESC);
    CREATE INDEX ix_weight_log_user_date_id ON dbo.WEIGHT_LOG(user_id ASC, log_date DESC, weight_log_id DESC)
        INCLUDE (weight_kg);
END;
GO

IF OBJECT_ID(N'dbo.DAILY_SUMMARY', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DAILY_SUMMARY (
        summary_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_daily_summary PRIMARY KEY,
        user_id INT NOT NULL,
        summary_date DATE NOT NULL,
        total_kcal DECIMAL(9,2) NOT NULL CONSTRAINT df_daily_summary_kcal DEFAULT 0,
        total_protein_g DECIMAL(8,2) NOT NULL CONSTRAINT df_daily_summary_protein DEFAULT 0,
        total_carbs_g DECIMAL(8,2) NOT NULL CONSTRAINT df_daily_summary_carbs DEFAULT 0,
        total_fat_g DECIMAL(8,2) NOT NULL CONSTRAINT df_daily_summary_fat DEFAULT 0,
        target_kcal_snapshot INT NULL,
        adherence_status NVARCHAR(20) NULL,
        is_over_target BIT NOT NULL CONSTRAINT df_daily_summary_over DEFAULT 0,
        CONSTRAINT uq_daily_summary_period UNIQUE (user_id, summary_date),
        CONSTRAINT fk_daily_summary_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_daily_summary_status CHECK (adherence_status IS NULL OR adherence_status IN (N'On target', N'Above target'))
    );
END;
GO

IF OBJECT_ID(N'dbo.PROGRESS_SUMMARY', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PROGRESS_SUMMARY (
        progress_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_progress_summary PRIMARY KEY,
        user_id INT NOT NULL,
        period_type NVARCHAR(10) NOT NULL,
        period_start DATE NOT NULL,
        period_end DATE NOT NULL,
        avg_kcal DECIMAL(9,2) NULL,
        avg_protein_pct DECIMAL(6,2) NULL,
        avg_carbs_pct DECIMAL(6,2) NULL,
        avg_fat_pct DECIMAL(6,2) NULL,
        CONSTRAINT uq_progress_summary_period UNIQUE (user_id, period_type, period_start),
        CONSTRAINT fk_progress_summary_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_progress_period CHECK (period_type IN (N'Week', N'Month', N'3 Months')),
        CONSTRAINT ck_progress_dates CHECK (period_end >= period_start)
    );
END;
GO

IF OBJECT_ID(N'dbo.PROGRESS_SUMMARY', N'U') IS NOT NULL AND COL_LENGTH(N'dbo.PROGRESS_SUMMARY', N'avg_kcal') IS NULL
    ALTER TABLE dbo.PROGRESS_SUMMARY ADD avg_kcal DECIMAL(9,2) NULL;
GO

IF OBJECT_ID(N'dbo.USER_STREAK', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.USER_STREAK (
        streak_id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_user_streak PRIMARY KEY,
        user_id INT NOT NULL,
        current_streak_days INT NOT NULL CONSTRAINT df_user_streak_current DEFAULT 0,
        longest_streak_days INT NOT NULL CONSTRAINT df_user_streak_longest DEFAULT 0,
        last_streak_date DATE NULL,
        updated_at DATETIME2(0) NOT NULL CONSTRAINT df_user_streak_updated DEFAULT SYSUTCDATETIME(),
        CONSTRAINT uq_user_streak_user UNIQUE (user_id),
        CONSTRAINT fk_user_streak_user FOREIGN KEY (user_id) REFERENCES dbo.USER_ACCOUNT(user_id) ON DELETE CASCADE,
        CONSTRAINT ck_user_streak_days CHECK (current_streak_days >= 0 AND longest_streak_days >= 0)
    );
END;
GO

/* Seed lookup data only when missing. */
IF NOT EXISTS (SELECT 1 FROM dbo.GOAL)
BEGIN
    INSERT dbo.GOAL (goal_name, goal_description) VALUES
      (N'Weight Loss', N'Burn fat and slim down'),
      (N'Maintain', N'Stay on track'),
      (N'Muscle Gain', N'Build strength and mass');
END;

IF NOT EXISTS (SELECT 1 FROM dbo.DIET_STYLE)
BEGIN
    INSERT dbo.DIET_STYLE (diet_name) VALUES
      (N'Keto'), (N'Vegan'), (N'Vegetarian'), (N'Balanced'), (N'Paleo'), (N'Mediterranean'), (N'Custom');
END;

IF NOT EXISTS (SELECT 1 FROM dbo.EXERCISE_TYPE)
BEGIN
    INSERT dbo.EXERCISE_TYPE (type_name) VALUES (N'Walking'), (N'Strength training');
END;
GO

/* Synthetic sample food catalogue for local UI testing; clearly labeled demo data. */
IF NOT EXISTS (SELECT 1 FROM dbo.FOOD WHERE data_source = N'Demo')
BEGIN
    INSERT dbo.FOOD (food_name, food_category, serving_weight_g, calories_kcal, protein_g, carbs_g, fat_g, data_source)
    VALUES
      (N'Boiled white rice', N'Grains', 100, 130, 2.7, 28.2, 0.3, N'Demo'),
      (N'Grilled chicken breast', N'Protein', 100, 165, 31.0, 0.0, 3.6, N'Demo'),
      (N'Boiled egg', N'Protein', 50, 78, 6.3, 0.6, 5.3, N'Demo'),
      (N'Banana', N'Fruit', 100, 89, 1.1, 22.8, 0.3, N'Demo'),
      (N'Whole milk', N'Dairy', 100, 61, 3.2, 4.8, 3.3, N'Demo');
END;
GO

PRINT N'OptiPathDb schema is ready. It contains the 25 user-focused tables.';
GO
