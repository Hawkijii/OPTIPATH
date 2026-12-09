# OptiPath Home, Exercise & Privacy Update

This cumulative patch is based on the group's uploaded `package(1).zip`. It includes the previously prepared Home / Exercise / Scanner / branded loading and Privacy & Data updates, plus the final intensity-aware Exercise improvements requested for the Home/Activity area.

## Included changes

### Home and daily activity
- Home shows exercise duration, workout count, and **estimated kcal burned** as a separate workout summary.
- The Home summary also shows how many logged workouts have an estimate; it does not imply that unestimated sessions burned zero calories.
- Daily steps and movement breaks remain separate from structured workouts to avoid double counting.
- Lifestyle & Habits now explains its purpose and contains only Steps, Movement breaks, Hydration, and Sleep. The unused Read for pleasure and Time outdoors rows are removed.

### Exercise
- Adds a broader fixed activity catalogue: Walking, Running, Cycling, Swimming, Hiking, Jump rope, Elliptical trainer, Rowing machine, Stair climber, Strength training, Calisthenics, Circuit training, HIIT, Aerobic dance, Yoga, Pilates, Zumba, Dancing, Badminton, Basketball, Pickleball, Soccer, Volleyball, Tennis, Table tennis, Boxing, and Other.
- Adds activity-specific effort choices (Light / Moderate / Vigorous) only where supported by separate reference descriptions. Activities with only one reference use **Typical** rather than fabricated effort tiers.
- The backend calculates the estimate from its own MET reference, duration, and the user's latest saved body weight. The browser does not submit or control MET values or estimated calories.
- Adds a custom activity name for `Other`. It is still saved, but it does not receive an invented calorie estimate.
- Adds owner-scoped edit and delete workout endpoints and UI actions.
- Corrects Progress workout session count to count actual workout entries rather than distinct workout days.
- Progress also reports estimated exercise calories and separates named custom activities in the type breakdown.

### Scanner and loading
- Scanner image preview keeps the full image visible rather than cropping it.
- The connecting state uses the existing OptiPath logo with a loading indicator.

### Privacy & Data
- Account deletion requires the signed-in owner's current password and the exact typed phrase `DELETE MY ACCOUNT`; it directly deletes personal records rather than creating a pending admin-review request.
- Deletion is performed in a SQL transaction and handles the `MEAL_LOG` → `MEAL_SCAN` relationship in a safe order.
- Shared catalogue records are retained.
- Turning off **Include metrics in data export** excludes profile measurement fields and related weight/activity/progress histories from the JSON export.

## Database changes

For an existing database, back up `OptiPathDb` first, then execute:

1. `database/07-exercise-intensity-migration.sql` — adds nullable intensity, MET snapshot, and custom activity name columns to `EXERCISE_LOG`. Existing exercise rows are preserved. The script is safe to execute more than once.
2. `database/05-notification-events-migration.sql` — only if the earlier `event_key` notification column/index error has not already been fixed in that database.

For a newly created database, `database/00-create-database.sql` now includes the new exercise columns.

## Apply

1. Back up the entire existing `OPTIPATH` project folder and the SQL Server database.
2. Extract this patch ZIP.
3. Copy its contents into the existing project root, preserving all relative paths. Replace matching files and add new files. Do not delete entire `src`, `backend`, `database`, or feature folders.
4. Open the project root in VS Code.
5. Stop any running API process with `Ctrl+C` before building the backend; an already-running `OptiPath.Api.exe` can lock the build output.
6. Run `npm test`, then `npm run build`.
7. Back up the database and apply the migration(s) above when needed.
8. Run `dotnet build backend/OptiPath.Api/OptiPath.Api.csproj`.
9. Start the API and browser, then test add / edit / delete workout using a disposable account with a saved body weight.

## Verification status in this workspace

- `npm test`: 82 tests passed.
- Relative import check: to be run as part of packaging QA.
- JSX syntax check: to be run as part of packaging QA.
- Vite production build: not run here because npm dependencies could not be installed offline (the npm cache lacks a locked package).
- .NET build: not run here because the .NET SDK is unavailable in this workspace.
- SQL Server migration and live API/browser flows: not run here.

## Important behavior and limitations

- Exercise calorie values are population-level MET estimates, not direct measurements or medical-grade calorie tracking.
- `Other` activities can be named and logged, but have no calorie estimate until matched to a supported reference in a later update. AI activity matching is intentionally not included in this patch.
- No weekly exercise goal is invented; the UI only shows a weekly target if one is configured later.
- Existing workout rows are preserved by the migration. Old rows without intensity/MET snapshots remain without those fields until edited; editing a row recalculates it with the selected reference and latest weight.
- Account deletion removes personal records from the active OptiPath database. It does not rewrite old database backups or automatically erase logs held by external email/AI providers or infrastructure services. Google-authenticated accounts still need a separate Google re-authentication deletion flow.
- No Coach avatar or pop-up Coach feature is added in this patch.
