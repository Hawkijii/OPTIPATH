# OptiPath project decisions

| Area | Current decision | Reason / behavior |
|---|---|---|
| Account method | Email + password only | Fewer dependencies; one backend account source in SQL Server. |
| Email verification | 6-digit code during registration | Confirms ownership of the email address before normal sign-in. |
| Password recovery | Separate 6-digit code + single-use reset token | Never reuses the registration-verification code. |
| Password storage | BCrypt hash, work factor 12 | Plain-text passwords are never stored. |
| Session | Signed JWT with expiry and token version | Logout and password change invalidate existing sessions. |
| User scope | One normal user account type | No Admin/Guest interfaces or role hierarchy. |
| Food image analysis | Optional OptiPath AI analysis through backend | Server-side key only; the result is a review draft, never an automatically saved meal. |
| Nutrition fallback | Verified local/Philippine reference first when available; otherwise clearly labelled estimate | Users can review and correct portions before saving. |
| Manual food entry | Always available | The app remains usable when external analysis is unavailable. |
| Local development | React + Vite, ASP.NET Core, SQL Server | Teammates clone the source and configure local secrets/database. |

## Security constraints

- Never store raw passwords, verification codes, reset tokens, or API keys.
- Never put server-side secrets in `VITE_*` variables or GitHub.
- Email registration and password-reset codes are separate records and endpoints.
- All account-owned routes require a valid JWT and scope reads/writes by the authenticated user ID.
- Do not save a scanned meal until the user confirms the reviewed draft.
