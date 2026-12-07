# Nutrition service

The frontend calls only the OptiPath ASP.NET Core API. It does not contain a local food catalogue and does not call third-party providers directly.

- Food search: `GET /api/nutrition/foods/search?q=` checks the OptiPath catalogue first. If it returns fewer than three matches, the frontend service also calls `POST /api/nutrition/foods/search-rapid`; third-party credentials remain on the backend.
- `searchNutritionFoods()` returns `{ items, warning }`. It reports provider failures when no results are available, surfaces partial-provider failures alongside usable results, and does not cache failed searches so they can be retried.
- Packaged food by barcode: `GET /api/nutrition/barcodes/{barcode}` (backend uses Open Food Facts v3).
- Meal records: `POST /api/meals` (backend validates and saves reviewed nutrition snapshots to the app database).

Read `docs/FREE-NUTRITION-APIS-AND-DATABASE-FLOW.md` at the project root for provider details, limits, database flow, and privacy notes.
