# Security and privacy baseline

| Area | Current implementation | Remaining review / limitation |
|---|---|---|
| Password storage | BCrypt, work factor 12 | Review work-factor upgrades if needed. |
| Email verification | Separate BCrypt-hashed six-digit code, 10-minute expiry, 5 attempts, 60-second resend cooldown; unverified accounts cannot sign in | Configure and test the sender domain; test wrong/expired/replayed codes. |
| Password reset | Separate hashed 6-digit code and SHA-256 reset token; 10-minute expiry; 5 attempts; token invalidation after password change | Verify sender delivery and test expiry/attempt boundaries. |
| Authentication | Signed JWT, expiry, token-version invalidation | Use HTTPS in deployment and rotate signing keys. |
| Authorization | User-owned routes require JWT and scope data by `sub` user ID | Run two-account cross-user access tests. |
| SQL injection | EF Core LINQ parameterization | Review any future raw SQL. |
| Input validation | API validates auth, profile, meal, scan image, dates and request values | Add further automated tests for edge cases. |
| Sensitive data | Verification/reset codes and tokens stored as hashes; raw scan image processed in memory | Define a retention policy and protect database backups/logs. |
| API keys | .NET User Secrets for local Development | Use managed secret storage in deployment; never commit keys. |
| Notifications | In-app notification records and read state | Reminder scheduling/push delivery is not included. |
| Account deletion | JWT-authenticated owner endpoint; current-password recheck plus typed `DELETE MY ACCOUNT` confirmation; deletion runs in a SQL transaction | Active OptiPath account records are deleted from the database. Database backups and third-party service logs follow their separate retention policies and are not erased by this endpoint. |

## Local development

- Use synthetic accounts and meal data for demos.
- Do not commit `appsettings.Development.json`, .NET User Secrets, `.env.local`, SQL passwords, AI analysis service keys, email delivery keys, or JWT signing keys.
- Do not share personal account data in screenshots.
- The API should not use SQL Server `sa` or a sysadmin login.

## Food-image analysis notice

The food-scanning screen must clearly state that the selected food photo is sent to an external AI service for analysis. Do not imply the results are exact: food identity, serving weight, and nutrients are estimates. Ask for consent before upload, avoid unnecessary personal information in photos, and require the user to review the result before saving it.
