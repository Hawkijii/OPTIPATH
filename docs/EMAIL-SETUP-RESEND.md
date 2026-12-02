# OptiPath transactional email setup

OptiPath uses the ASP.NET Core API to send transactional email for account verification and password recovery. The browser never receives the provider API key.

## Email flows

### Registration verification

1. A user submits the registration/onboarding form.
2. The API creates an account with `email_verified = 0`, stores a BCrypt hash of a six-digit verification code, and sets a 10-minute expiry.
3. The API sends the code through the configured email sender.
4. The user enters the code in OptiPath. The API permits up to five attempts and invalidates the code after successful use.
5. The account is marked verified. The user can sign in with email and password.

A resend is subject to a 60-second cooldown. Resending invalidates older unused verification codes. The API's sensitive-auth rate limiter also applies.

### Forgot Password

1. The user enters their email address.
2. The API returns the same general response whether or not an active account exists.
3. If an account exists, a separate password-reset code is stored as a BCrypt hash and emailed.
4. The code expires after 10 minutes and allows up to five attempts.
5. A successful code check returns a short-lived random reset token. Only its SHA-256 hash is stored in SQL Server.
6. The new password is BCrypt-hashed. Existing JWT sessions are invalidated by incrementing `token_version`.
7. The API attempts to send a password-changed notification.

Registration verification and password reset use separate SQL tables and separate API routes. A password-reset code cannot verify a newly registered account.

## Resend setup

1. Create a Resend account for the OptiPath project.
2. Add a sending domain that the team controls.
3. Add the DNS records shown by Resend at the domain's DNS provider.
4. Wait until Resend reports the domain as verified.
5. Create a restricted API key with sending access only.
6. Store the key locally using .NET User Secrets.

Open CMD in `backend/OptiPath.Api`:

```cmd
dotnet user-secrets set "Email:ResendApiKey" "YOUR_ROTATED_RESEND_API_KEY"
dotnet user-secrets set "Email:From" "OptiPath <noreply@YOUR_VERIFIED_DOMAIN>"
```

Use a sender address at the verified domain. Do not use the API key that appeared in a shared screenshot/chat; revoke or rotate any exposed key first. Never put the replacement key in source files, `.env.local`, screenshots, or GitHub.

## Development without delivery credentials

In Development only, when no Resend key is configured, the API logs the one-time code to the API terminal. If a configured Resend send fails or times out in Development, the API logs the provider error and a Development-only fallback code as well. This fallback is never written in Production. For password recovery, the UI uses a generic message to avoid revealing whether an email is registered; check the API terminal during local Development. Production startup/registration does not treat an unconfigured email sender as a valid delivery configuration.

## Local end-to-end test

1. Start SQL Server and confirm `https://localhost:7001/api/health` reports `database: connected`.
2. Start the API and Vite frontend.
3. Register with an inbox the team can access.
4. Confirm a verification email arrives, enter the code, and sign in.
5. Sign out, request a password reset for the same email, and enter the separate reset code.
6. Set a new password, confirm the password-changed email, and sign in with the new password.
7. Verify that a wrong, expired, or already-used code is rejected.

For actual inbox delivery, the sender domain must be verified at Resend. A successful local build alone does not prove email delivery.
