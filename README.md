# OptiPath Frontend — API-first handoff

Mobile-first React + Vite frontend mapped to the OptiPath Figma screens supplied by the group. It retains the existing OP mark, warm off-white background, emerald actions, rounded white cards, macro summary cards, and five-item bottom navigation.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Set `VITE_API_BASE_URL` to the exact ASP.NET Core URL printed by `dotnet run`, including `/api`. Example only: `https://localhost:7001/api`. Restart Vite after changing it.

**There is no demo login or sample member account.** You need a running ASP.NET Core API with the routes in `../docs/BACKEND-HANDOFF-DOTNET.md`. If the API is unavailable, sign-in and data actions show a real connection/error state and do not pretend to save anything.

## Architecture

```text
src/
├── components/       Reusable UI, layout, feedback
├── pages/            Auth, onboarding, dashboard, diary, scanner, progress, profile, settings
├── features/         Nutrition calculations and domain rules
├── hooks/            Reusable React state hooks
├── services/
│   ├── api/          ASP.NET HTTP client, JWT Bearer header, DTO handling
│   └── nutrition/    Normalizes backend nutrition DTOs
├── utils/            Date, formatting and local UI preference helpers
├── App.jsx           App orchestration and API-backed state
├── main.jsx          React entry point
└── styles.css        Figma-aligned design system
```

`localStorage` is used only for non-sensitive presentation preference (theme/text/accessibility). Account, profile, meals, goals, activities, progress, notifications, and preferences are loaded/saved through ASP.NET endpoints. JWT is held in `sessionStorage` for the current browser tab session; it is not printed or logged.

## API work for backend teammate

Read:

- `../docs/BACKEND-HANDOFF-DOTNET.md` — JWT flow from the class lesson, AuthResponse DTO, claim names, route table, request/response examples, CORS, database persistence.
- `../docs/FREE-NUTRITION-APIS-AND-DATABASE-FLOW.md` — USDA + Open Food Facts, the search → review → database-record flow, and suggested relational tables.
- `../backend-reference/OptiPath.Nutrition/` — optional C# HttpClient/Minimal API nutrition-provider integration samples.

### JWT response expected by frontend

```json
{
  "message": "Login successful.",
  "token": "<signed-jwt>",
  "tokenType": "Bearer",
  "expiresAt": "2026-11-28T15:00:00Z",
  "role": "Member",
  "user": {
    "id": "<user-guid>",
    "firstName": "Sample",
    "lastName": "Member",
    "fullName": "Sample Member",
    "email": "member@example.com",
    "role": "Member"
  }
}
```

This frontend also accepts a flat `role` / identity response and `expiration` alias to accommodate the response shape shown in the class transcript. After every successful login it calls `GET /auth/me` to resolve identity from the validated claims, and it calls the same endpoint when restoring a session after reload.

### Meal persistence

The frontend searches foods through `GET /nutrition/foods/search?q=` (USDA proxy), barcode through `GET /nutrition/barcodes/{barcode}` (Open Food Facts proxy), and saves a reviewed meal through `POST /meals`. The backend must derive the member ID from JWT, validate the payload, write `MealEntries` and `MealEntryItems` in one transaction, preserve the returned provider/nutrition values as an item snapshot, write an audit event, and return the persisted record. It must not return success before the database commit.

### Third-party food API plan

- USDA FoodData Central: obtain a free key at https://api.data.gov/signup/; documented default limit is 1,000 requests/hour/IP for a registered key. Used for generic food search.
- Open Food Facts API v3: barcode lookup without a read API key; custom User-Agent required; product reads are limited to 15/minute/IP. Do not use its search endpoint for type-ahead.
- Both calls are proxied by ASP.NET. The browser must never call providers with keys or store provider credentials.
- Optional AI vision: keep behind `/meals/scan` in ASP.NET. Food catalogues do not identify plated meal portions by themselves. If AI is not configured, return a clean 503 and retain the manual entry path.

See provider documentation in the docs folder and official links inside `FREE-NUTRITION-APIS-AND-DATABASE-FLOW.md`.

## Security

- Never commit `.env`, `.env.local`, JWT signing keys, DB credentials, API keys, or real student/member records.
- Commit `.env.example` placeholders only.
- `VITE_*` values are public browser config, not secrets.
- Keep USDA/Gemini secrets in ASP.NET User Secrets locally and server environment variables after deploy.
- The backend must enforce roles and record ownership. Public registration must always assign `Member`; `NutritionCoach` and `Administrator` are provisioned securely. The current Figma screens define Member only, so the frontend blocks privileged roles from loading Member data until those workspaces are designed. Hiding a UI item is not authorization.

## Test checklist once API is running

1. Register a new dummy Member, log out, and log in with the created credentials.
2. Confirm `/auth/me` returns identity from the validated JWT.
3. Search “banana” or “cooked rice”; verify food name, source, calories and macros.
4. Add a food, adjust serving, save, refresh the app and confirm the meal remains in SQL-backed diary.
5. Update and delete a meal; verify ownership and audit entries server-side.
6. Scan a real packaged barcode; if no product is found, confirm the user is not given fabricated nutrition values.
7. Try scanner when AI is unavailable; confirm manual entry still works.
8. Expire/invalid JWT; confirm protected requests return 401 and frontend returns to login.
9. Test empty states, provider throttling, API offline state, invalid fields, 360–390 px mobile and desktop.

## Verification

Run `npm run build` after `npm install` on the group's machine. The project sources should also be checked with the provided Node test script using `npm test`.
