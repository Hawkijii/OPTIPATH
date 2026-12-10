# API contract

Base URL in local development: `https://localhost:7001/api`.

Protected endpoints require:

```http
Authorization: Bearer <JWT>
```

The API uses one normal account type. There is no `role` claim and no Admin/Guest endpoint group.

## Authentication (public unless noted)

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Create an unverified email/password account, profile and initial nutrition records; send a six-digit email-verification code |
| POST | `/auth/email-verification/verify-code` | Verify a registration code and mark the account email as verified |
| POST | `/auth/email-verification/resend` | Invalidate prior active verification codes and send a new code (60-second cooldown) |
| POST | `/auth/email-change/request` | Request a verification code for a new sign-in email (protected) |
| POST | `/auth/email-change/verify` | Verify a code and update the authenticated account's sign-in email (protected) |
| POST | `/auth/login` | Verify BCrypt password, require verified email, and return JWT |
| GET | `/auth/me` | Return current authenticated user's profile **(protected)** |
| POST | `/auth/logout` | Increment token version and invalidate this user's issued tokens **(protected)** |
| POST | `/auth/password/forgot` | Request a 6-digit email reset code |
| POST | `/auth/password/verify-code` | Verify reset code and return short-lived reset token |
| POST | `/auth/password/reset` | Replace password using verified reset token |

Registration JSON example:

```json
{
  "email": "test.user@example.com",
  "password": "DemoPassword123!",
  "fullName": "Test User",
  "age": 22,
  "sex": "Other",
  "heightCm": 165,
  "weightKg": 60,
  "goalType": "Maintain",
  "activityLevel": "Moderate",
  "dietPreferences": ["Balanced"],
  "allergies": "",
  "acceptedTerms": true
}
```

Login response includes `token`, `tokenType`, `expiration`, `message`, and `user`. `GET /auth/me` returns `id`, `userId`, `email`, name fields, age, sex, height, latest weight, BMI, TDEE, activity level, goal, diet preferences, and restrictions.

Registration email-verification process:

1. `POST /auth/register` with the profile/onboarding payload. The API creates the account as unverified and sends a six-digit code.
2. `POST /auth/email-verification/verify-code` with `{ "email": "...", "code": "123456" }`.
3. If the user did not receive the message, `POST /auth/email-verification/resend` can issue a replacement code after the cooldown.
4. Login is allowed only after `email_verified = 1`.

Verification codes are BCrypt-hashed, expire after 10 minutes, and allow up to five attempts. New codes invalidate prior active codes. The email-verification flow is separate from password recovery.

Password reset process:

1. `POST /auth/password/forgot` with `{ "email": "..." }`.
2. Read the 6-digit code from the configured email. Without an email key, local Development writes it to the API terminal.
3. `POST /auth/password/verify-code` with `{ "email": "...", "code": "123456" }`.
4. Use returned `resetToken` in `POST /auth/password/reset` with `{ "resetToken": "...", "newPassword": "..." }`.

The API stores a BCrypt hash of the six-digit verification code and a SHA-256 hash of the high-entropy random reset token. Codes expire after 10 minutes and allow up to five attempts. Passwords are BCrypt-hashed. The reset response deliberately does not reveal whether an email account exists.

## User workspace (protected)

| Method | Route | Purpose |
|---|---|---|
| GET / PUT | `/profile` | Read/update profile and latest weight |
| GET / POST / DELETE | `/profile/photo` | Read, upload (multipart `image`, JPG/JPEG/PNG/WebP, up to 5 MB), or remove the authenticated user's profile picture |
| GET / PUT | `/goals` | Read/update daily calorie and macro targets |
| GET / POST | `/meals` | List a date's diary items / create a confirmed meal |
| PUT / DELETE | `/meals/items/{id}` | Update or delete one owned meal item |
| POST | `/meals/scan` | Analyze image using configured OptiPath AI service; returns a review draft only |
| GET | `/nutrition/foods/search?q=rice` | Search local `FOOD` catalogue |
| GET | `/nutrition/barcodes/{barcode}` | Lookup a barcode already stored in local `FOOD` catalogue |
| GET / POST | `/activity` | Read or add exercise entries for a date; POST accepts `type`, `durationMinutes`, optional activity-specific `intensity`, optional `customActivityName` for `Other`, and notes |
| PUT / DELETE | `/activity/{id}` | Update or delete one workout owned by the authenticated user; estimates are recalculated by the backend on update |
| GET / PATCH | `/notifications`, `/notifications/{id}/read` | List owned notifications and mark read |
| GET / PUT | `/wellness` | Read/update one daily lifestyle record |
| GET / PUT | `/preferences` | Read/update units, appearance, privacy, and reminder switches; PUT may include `targets` to atomically save unit selections with nutrition targets |
| GET | `/progress?range=week\|month\|3months` | Read weight/adherence/macro/streak summaries |
| POST | `/feedback` | Submit feedback |
| GET | `/privacy/data-export` | Download the authenticated user’s data as JSON; weight, height, BMI, TDEE, activity level and metric histories are included only when the export-metrics preference is enabled |
| POST | `/privacy/delete-account` | Permanently delete the authenticated user’s account and personal records; requires `currentPassword` and `confirmationText: "DELETE MY ACCOUNT"` |
| GET | `/health` | API + database connectivity check (public) |

`PUT /preferences` merges supplied unit keys. Its optional `targets` object uses `dailyCalorieTarget` (kcal), `proteinTargetGrams`, `carbohydrateTargetGrams`, and `fatTargetGrams`; these are saved with the unit settings in one request.

## Meal logging contract

`POST /meals` accepts a selected date, one meal type, optional scan ID, and 1–30 confirmed food items. Nutrient numbers sent by React are totals for the selected servings. The API stores per-serving nutrient snapshots plus quantity and portion grams, calculates meal totals, updates daily summary and meal-logging streak, and returns the new meal ID.

Example:

```json
{
  "date": "2026-12-02",
  "meal": "Lunch",
  "scanId": null,
  "items": [
    {
      "foodId": 1,
      "name": "Boiled white rice",
      "provider": "Demo",
      "servingGrams": 100,
      "servings": 1.5,
      "calories": 195,
      "protein": 4.1,
      "carbs": 42.3,
      "fat": 0.5,
      "serving": "100 g"
    }
  ]
}
```

For a scan, `POST /meals/scan` creates `MEAL_SCAN` and `SCAN_DETECTED_FOOD` records and returns `scanId` plus draft items. It **does not** create a meal. The user reviews/adjusts and confirms with `POST /meals`, which links `scanId` to `MEAL_LOG`.

## Email delivery

The API uses `ResendEmailService` from the backend only. Configure `Email:ResendApiKey` and `Email:From` using .NET User Secrets. The sender domain must be verified with the delivery provider before sending to real users. Never place the key in React, `.env.local`, `appsettings.json`, or GitHub.

## Swagger

Run the API in Development and open `https://localhost:7001/swagger`. Click **Authorize**, paste the JWT value (without `Bearer `), then test protected endpoints. Swagger UI is a development testing aid; it is not a separate backend service or a DBMS requirement.

## Current scope limits

- Food search is currently the local SQL food catalogue. A full USDA/Open Food Facts sync/import worker is not included.
- Barcode lookup works only for barcodes already stored in `FOOD`; it is not a live barcode-provider integration.
- Reminder preferences are stored in `REMINDER`; timed delivery/scheduler/push notification service is not included yet.
- AI food-image scanning is optional and requires a backend key/quota. If disabled/unavailable, manual food entry is the fallback.
- Account deletion is immediate after owner re-authentication and typed confirmation. The endpoint manually deletes meal rows before scans to satisfy the `MEAL_LOG.scan_id` `NO ACTION` foreign key, then deletes `USER_ACCOUNT` so its personal rows cascade. Existing `DATA_REQUEST` rows are legacy records and cascade away with the account.


## Exercise logging contract

The activity catalogue and MET references are defined by the backend exercise estimator. The UI offers only the intensity levels available for the selected activity. `Other` requires a custom activity name and is saved without a calorie estimate until a reliable catalogue match is available. The API ignores client-supplied calorie estimates and calculates from its selected MET reference, duration, and latest saved user weight. GET returns the stored intensity and MET snapshot so past estimates remain explainable if references change later.
