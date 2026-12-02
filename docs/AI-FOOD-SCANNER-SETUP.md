# OptiPath AI food analysis setup

The scanner is optional and runs through the ASP.NET Core API. React uploads a JPG, PNG, or WebP image to `POST /api/meals/scan`; the backend analyzes it and returns a draft for the user to review. A meal is not added to the diary until the user confirms it.

## Configure the service key

Open CMD in `backend/OptiPath.Api` and save the provider key as a .NET User Secret:

```cmd
dotnet user-secrets set "FoodAnalysis:ApiKey" "YOUR_AI_SERVICE_API_KEY"
```

The model identifier is configured internally by the API. Do not add the key to React, `.env.local`, `appsettings.json`, screenshots, or GitHub. Each teammate should store the key locally with .NET User Secrets.

## Run and test

```cmd
dotnet restore
dotnet build
dotnet run
```

Start the frontend in a second CMD window from the repository root:

```cmd
npm install
npm run dev
```

Use a clear food-only photo under 8 MB. Accept the analysis notice, run the scan, review the identified foods and estimated portions, edit anything that looks incorrect, then explicitly add the confirmed meal to the diary.

## Accuracy and privacy

Food recognition, serving weight, and nutrition values from a photograph are estimates. A photo cannot reveal hidden oil, sugar, sauces, recipe quantities, or exact weight. Prefer an exact verified local nutrition reference when available. Otherwise label results as AI estimates and require user review.

The photo is processed by an external AI service through the backend; it is not stored as a raw image in the SQL database by the current implementation. Tell users what is sent before they consent. Avoid uploading faces, IDs, medical documents, or other unnecessary personal information. Manual food entry remains available when the service is not configured or temporarily unavailable.
