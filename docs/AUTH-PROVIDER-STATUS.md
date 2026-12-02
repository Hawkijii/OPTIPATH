# Authentication flow

OptiPath uses one account method: **email and password** through the ASP.NET Core API and SQL Server. External sign-in providers and phone OTP are not part of the current scope. The browser does not need a third-party authentication SDK.

## Registration and verification

1. A new user enters an email and password, accepts the terms/privacy notice, and completes the onboarding profile.
2. The API creates the account as unverified (`email_verified = 0`), stores the BCrypt password hash, creates the user's profile and initial nutrition records, and sends a six-digit email verification code.
3. The user enters the code. Codes are BCrypt-hashed in `EMAIL_VERIFICATION_CODE`, expire after 10 minutes, and allow up to five attempts.
4. Successful verification marks the account as verified. Only then can the user sign in.
5. If an email cannot be found, the response remains generic; the resend endpoint has a 60-second cooldown.

## Password recovery

Forgot Password uses a separate `PASSWORD_RESET_CODE` flow. It sends a six-digit code, verifies the code, creates a short-lived single-use reset token, and stores only the token hash. Passwords remain BCrypt-hashed. A successful reset increments the account token version so previously issued access tokens are invalidated.

## Existing accounts

`database/03-email-verification-migration.sql` marks accounts that existed before the email-verification feature as verified so existing test users are not locked out. New registrations remain unverified until confirmation.

## Email delivery

The API uses the backend `ResendEmailService` for registration confirmation, password recovery, and a password-changed notice. Configure `Email:ResendApiKey` and `Email:From` with local .NET User Secrets. The sender domain must be verified before sending to real recipients. Never commit the API key or use it in frontend code. In Development only, when delivery is not configured, the code is written to the API terminal for local testing.
