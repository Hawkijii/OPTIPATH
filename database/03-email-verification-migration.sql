/*
  OptiPath migration: email verification codes.
  Safe for an existing OptiPathDb. Does not drop or truncate any data.
  Existing accounts are grandfathered as verified so current users are not locked out.
  New registrations after this migration are created with email_verified = 0.
*/
USE [OptiPathDb];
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


-- Add the same attempt/expiry guards to the existing password-reset table when its
-- current rows satisfy them. The API also enforces these limits on every request.
IF OBJECT_ID(N'dbo.ck_password_reset_attempts', N'C') IS NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.PASSWORD_RESET_CODE WHERE attempts > 5)
BEGIN
    ALTER TABLE dbo.PASSWORD_RESET_CODE
    ADD CONSTRAINT ck_password_reset_attempts CHECK (attempts <= 5);
END;
GO

IF OBJECT_ID(N'dbo.ck_password_reset_expiry', N'C') IS NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.PASSWORD_RESET_CODE WHERE expires_at <= created_at)
BEGIN
    ALTER TABLE dbo.PASSWORD_RESET_CODE
    ADD CONSTRAINT ck_password_reset_expiry CHECK (expires_at > created_at);
END;
GO

UPDATE account
SET email_verified = 1
FROM dbo.USER_ACCOUNT AS account
WHERE account.email_verified = 0
  AND NOT EXISTS (
      SELECT 1
      FROM dbo.EMAIL_VERIFICATION_CODE AS verification
      WHERE verification.user_id = account.user_id
  );
GO

-- Older scan records used an internal model/provider label. Keep saved records searchable only
-- as AI estimates, not as trusted reusable food-catalogue entries.
UPDATE dbo.FOOD SET data_source = N'AI Estimate' WHERE data_source = N'Gemini';
UPDATE dbo.MEAL_SCAN SET provider = N'AI Food Analysis' WHERE provider = N'Gemini';
GO

SELECT COUNT(*) AS EmailVerificationTableCount
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = N'EMAIL_VERIFICATION_CODE';
GO
