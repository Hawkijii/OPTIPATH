# OptiPath data dictionary

All tables are in the `dbo` schema. Primary keys are `INT IDENTITY(1,1)` unless stated. Foreign keys and check constraints are defined in `database/00-create-database.sql`.

| Table | Purpose | Main columns |
|---|---|---|
| USER_ACCOUNT | Authentication account | `user_id` PK, `email` unique, `password_hash` BCrypt, `auth_provider` = Email, `terms_accepted`, `email_verified`, `is_active`, `token_version`, timestamps |
| GOAL | Lookup for nutrition goal | `goal_id` PK, `goal_name`, `goal_description` |
| DIET_STYLE | Lookup for diet preferences | `diet_style_id` PK, `diet_name` unique |
| FOOD | Local food catalogue | `food_id` PK, `food_name`, category, serving weight, calories/protein/carbs/fat per serving, source, optional external ID/barcode/brand |
| EXERCISE_TYPE | Exercise lookup | `exercise_type_id` PK, `type_name` unique |
| USER_PROFILE | User's onboarding/profile details | `profile_id` PK, `user_id` unique FK, `goal_id` FK, full name, age, sex, height, activity level, BMI/TDEE estimates, restrictions, photo path |
| USER_DIET_PREFERENCE | Profile ↔ diet-style junction | Composite PK `(profile_id, diet_style_id)`; both columns are FKs |
| NUTRITION_TARGET | Current daily nutrition targets | `target_id` PK, `user_id` unique FK, daily calories/protein/carbs/fat targets, update time |
| USER_SETTINGS | One settings row per user | `settings_id` PK, `user_id` unique FK, energy/weight/height units, theme, text size, contrast/motion, privacy toggles |
| REMINDER | Reminder switches/schedules | `reminder_id` PK, `user_id` FK, category, name, time/interval/window, enabled state |
| NOTIFICATION | In-app notifications | `notification_id` PK, `user_id` FK, type, title, message, sent time, read state/time |
| EMAIL_VERIFICATION_CODE | Registration email-confirmation codes | `email_verification_id` PK, `user_id` FK, BCrypt-hashed six-digit code, expiry, attempt count, used state, created time |
| PASSWORD_RESET_CODE | Email password-recovery sessions | `reset_id` PK, `user_id` FK, BCrypt-hashed verification code, SHA-256-hashed reset token, expiry, attempts, used/verified timestamps |
| FEEDBACK | Legacy feedback records retained only for historical personal data export and account-deletion cascade | `feedback_id` PK, `user_id` FK, topic, message, submitted time |
| DATA_REQUEST | Legacy user data-request records | `request_id` PK, `user_id` FK, type, included data/reason, status, requested time; not used by the current direct-delete flow |
| MEAL_SCAN | Food-photo scan session | `scan_id` PK, `user_id` FK, upload/camera source, optional private file path, status, provider, scanned time, error message |
| MEAL_LOG | One saved meal event | `meal_id` PK, `user_id` FK, optional unique `scan_id` FK, date, meal type, total calories/macros, timestamps |
| MEAL_ITEM | Foods/portions inside a meal | `meal_item_id` PK, `meal_id` FK, `food_id` FK, quantity, portion grams, food name and nutrient snapshots |
| SCAN_DETECTED_FOOD | Candidate foods returned by a scan | `detected_id` PK, `scan_id` FK, `food_id` FK, estimated weight, quantity |
| EXERCISE_LOG | User exercise entry | `exercise_id` PK, `user_id` FK, date, `exercise_type_id` FK, duration, estimated calories, `intensity_level`, `met_value`, `custom_activity_name`, status |
| DAILY_LIFESTYLE_LOG | Daily steps/activity/hydration/sleep | `lifestyle_id` PK, `user_id` FK, date, metrics/goals, unique `(user_id, log_date)` |
| WEIGHT_LOG | Weight history | `weight_log_id` PK, `user_id` FK, date, weight in kg |
| DAILY_SUMMARY | Daily calorie snapshot | `summary_id` PK, `user_id` FK, date, total calories, target snapshot, adherence/over-target state, unique `(user_id, summary_date)` |
| PROGRESS_SUMMARY | Period macro summary | `progress_id` PK, `user_id` FK, period type/start/end, average macro percentages, unique `(user_id, period_type, period_start)` |
| USER_STREAK | Current and longest meal-logging streak | `streak_id` PK, `user_id` unique FK, current/longest days, last streak date, updated time |

## Data rules

- Passwords are never stored as plain text. `password_hash` contains a BCrypt hash.
- Registration verification codes are BCrypt-hashed in `EMAIL_VERIFICATION_CODE`; raw codes are never stored.
- Password-reset codes are BCrypt-hashed and reset tokens are SHA-256-hashed in `PASSWORD_RESET_CODE`; raw codes/tokens are never stored.
- `MEAL_ITEM` nutrient snapshot columns are per one selected serving; `quantity` is the number of servings; `portion_g` stores total gram portion. Meal totals are computed as snapshot × quantity.
- `FOOD` is a local catalogue, not a promise that every external food database is synced.
- `MEAL_SCAN.image_file` is optional. The starter processes the uploaded image in memory and does not persist raw image files.
- `USER_PROFILE` does not duplicate current weight. The latest current weight is read from `WEIGHT_LOG`; onboarding creates the first measurement.
- BMI/TDEE are estimates from submitted profile data. They are not a diagnosis or clinical prescription. TDEE is estimated with Mifflin–St Jeor only for the supported adult age range and male/female formula inputs. If the onboarding screen supplies its own calorie/macro targets, the API saves those; otherwise the API derives a goal-adjusted calorie estimate and a 25/45/30 macro split. Users can edit targets later. These defaults must be reviewed against the final Figma and instructor-approved nutrition rules.
- `DAILY_LIFESTYLE_LOG` currently uses one row per user per date. If the app later stores multiple water or sleep events per day, split those events into their own tables rather than duplicating this daily row.
- `USER_STREAK` counts calendar days with at least one confirmed saved meal, not mere app opens and not calorie-goal achievement.
