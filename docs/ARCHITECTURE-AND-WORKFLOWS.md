# Architecture and core workflows

## Three-tier architecture

![OptiPath three-tier architecture](three-tier-architecture.png)

```text
React + Vite (browser)
    | HTTPS / JSON / JWT bearer
    v
ASP.NET Core Minimal API (.NET 10)
    | Entity Framework Core / parameterized SQL
    v
SQL Server 2019 (OptiPathDb)

Optional backend integrations:
- AI food-analysis service: meal image understanding (server-side API key)
- Transactional email service: registration verification and password recovery (server-side API key)
```

React owns presentation and input state. The API owns validation, authentication, nutrition calculations/snapshots, and user ownership checks. SQL Server persists the data. The OptiPath AI food-analysis service is called only by the API; the browser never receives its private key. Email delivery is also performed by the API.

## Main member process

![OptiPath core user business process](user-business-process.png)

### Registration and onboarding

1. User enters email/password and accepts the terms/privacy notice.
2. User supplies name, age, sex, height, current weight, activity level, goal, and diet preferences.
3. API validates fields, hashes the password with BCrypt, and creates the account with `email_verified = 0`, profile, targets, settings, streak, and initial weight records.
4. API stores a hash of a short-lived email-verification code and sends the code to the submitted email address.
5. User enters the code. The API verifies it, marks the email verified, and invalidates the code.
6. User signs in with email/password; only verified accounts receive a JWT. The frontend loads that member's data.

### Manual food entry

1. User searches the local food catalogue or manually enters nutrition values.
2. User chooses meal date/type and quantity.
3. React sends `POST /meals` after the user confirms.
4. API validates, saves `MEAL_LOG` and `MEAL_ITEM`, preserves nutrient snapshots, updates `DAILY_SUMMARY` and `USER_STREAK`.

### Photo scanning

1. User uploads or captures JPG/PNG/WebP (maximum 8 MB).
2. API sends image bytes to OptiPath AI using a server-side key.
3. API stores the scan and candidate foods, then returns `scanId` plus draft food items.
4. User reviews names/portion/nutrients and adjusts servings.
5. Only the confirmation action sends `POST /meals`; scan and meal become connected.
6. If OptiPath AI is not configured or quota is reached, app offers manual entry. No meal is silently saved.

### Daily activity and progress

- Exercise sessions are saved in `EXERCISE_LOG` and reference `EXERCISE_TYPE`. Each supported workout stores its intensity and MET snapshot so the backend can estimate exercise energy from the latest saved weight and duration. Users can add, edit and delete their own workout entries.
- A custom `Other` activity name is stored on the user's exercise row; it is not added as a shared catalogue entry and does not receive an unsupported calorie estimate.
- Steps, hydration, movement breaks and sleep are saved in one `DAILY_LIFESTYLE_LOG` per day. They remain separate from structured exercise sessions to avoid double counting.
- Weight measurements are saved in `WEIGHT_LOG`.
- Progress charts are computed from saved records and `DAILY_SUMMARY`.

## Security boundaries

- Passwords: BCrypt hash, work factor 12.
- Registration verification code: BCrypt hash, 10-minute expiry, five attempts maximum, 60-second resend cooldown.
- Password reset code/token: BCrypt code hash and SHA-256 reset-token hash, 10-minute expiry, five attempts maximum.
- JWT: signed with a server-side key; account `token_version` invalidates prior tokens on logout/reset.
- Access: user ID comes from validated JWT `sub`; every personal-data query filters by that ID.
- SQL injection: EF Core LINQ/parameterized queries; do not build SQL strings from user input.
- Secrets: .NET User Secrets locally; environment/secret manager in deployed environment. No secrets in Vite `VITE_*` values.
- Upload: JPG/PNG/WebP only, max 8 MB, processed in memory, not served from `wwwroot`.

## Not implemented by this starter

- Background reminder scheduler and push notifications.
- Live USDA/Open Food Facts catalogue sync and live barcode-provider integration.
- Owner-confirmed account deletion from Privacy & data; no admin/reviewer role is required. The old `DATA_REQUEST` table remains only for legacy request records and is deleted with its owner account.
- Production cloud deployment, storage and email provider configuration.
