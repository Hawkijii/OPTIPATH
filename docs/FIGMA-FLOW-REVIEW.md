# Figma flow review and implementation notes

The supplied Figma text exports were reviewed as reference material for the current user-facing flow. The exports include authentication/onboarding, home/progress/activity, scanner/diary/manual entry, profile, and settings screens. This review is based on the provided exports, not a pixel-perfect inspection of the live Figma file.

## Authentication and onboarding

**Reference screens:** Create Account, Login, Forgot Password, six-digit verification, email-verified success, new password, body metrics, goal choice, and diet preferences.

**Implementation decision:** use one email/password account method. Create Account collects email/password/confirmation and consent, then continues to profile onboarding. After onboarding, the API creates an unverified account and sends a separate six-digit email confirmation code. Successful verification shows a confirmation state before continuing to the app. Normal login does not send a code. Forgot Password is a separate email reset-code flow.

**Removed from current scope:** duplicate “Sign in with Email” action, external sign-in buttons, and phone OTP. The existing ASP.NET Core API remains the identity source of truth.

## Home, diary, scanning, and activity

- Home shows the daily calorie target, consumed/remaining values, macro totals, quick add/scan actions, and daily activity. These values must come from the signed-in user's API records; sample dates/numbers from the prototype are not production data.
- Food Diary groups saved meal items by meal and date. Manual entries and scan-reviewed meals use the same confirmation/save API contract.
- Scan supports camera capture or image upload, consent, a visible analysis/loading state, a review/edit step, and a clear failure state with manual-entry fallback. No scanned meal is saved until the user confirms it.
- Activity and lifestyle are separate from food calories. Exercise calories must not silently increase the daily food target.
- The reference also mentions reading and time outdoors. The current database stores steps, hydration, sleep, and movement breaks, but not reading minutes or outdoor time. Add those only if the team decides they are required; they would need an ERD/API change.

## Progress

The reference includes weight trend, calorie adherence, average macros, exercise duration, workout sessions, and activity breakdown. The current API provides weight history, saved calorie summaries, macro averages, and streaks. Exercise progress detail should be checked against the actual Figma frame and backend response before presenting it as fully implemented; prototype sample values must not be hard-coded.

## Profile and settings

- Profile is a summary of personal metrics, calorie/macro targets, goal, diet preference, restrictions, and progress.
- Edit Profile owns personal details. Email is read-only in the current profile editor because changing an account email requires a separate re-verification process.
- Goals & Preferences owns the primary goal, diet preferences, and allergies/restrictions.
- Settings owns reminders, units/targets, appearance/accessibility, privacy/data, and help/feedback.
- Privacy export downloads the authenticated user’s data. Account deletion is owner-initiated, requires the current password and the typed phrase `DELETE MY ACCOUNT`, and removes personal records from the active OptiPath database without an admin review step.
- Reminder preferences can be stored, but a background scheduler/push-delivery service is not included yet.

## Consistency and accessibility checks

- Avoid duplicate edit controls that open different screens for the same data.
- Keep one source of truth in SQL Server; never use the Figma prototype's example profile, dates, calories, or weight as live data.
- Show loading, empty, success, and error states for asynchronous operations.
- Use labels, keyboard focus states, visible validation, readable contrast, and touch targets large enough for mobile.
- Keep a mobile bottom navigation on phones and a desktop sidebar on larger screens. Test phone widths, tablet widths, and common laptop/desktop widths before the final demo.
