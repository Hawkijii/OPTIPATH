# Gemini food-photo scanner setup

The scanner is optional and runs through the ASP.NET Core API. React uploads a JPG, PNG, or WebP image to `POST /api/meals/scan`; the API calls Gemini and returns detected food items for the user to review. A meal is not added to the diary until the user confirms it.

## Configure the API key on this computer

1. Open Google AI Studio and create an API key: https://aistudio.google.com/app/apikey
2. Keep the key private. Do not paste it into React, `.env.local`, `appsettings.json`, GitHub, or this ZIP.
3. Open CMD in `backend\OptiPath.Api` and run:

```cmd
 dotnet user-secrets set "Gemini:ApiKey" "PASTE_YOUR_GEMINI_API_KEY_HERE"
```

The default model is `gemini-3.1-flash-lite` in `appsettings.json`. To override it for this computer only:

```cmd
 dotnet user-secrets set "Gemini:Model" "gemini-3.1-flash-lite"
```

Restart the API after changing User Secrets. A classmate's computer has a separate User Secrets store, so configure the key separately there. The key is never included in this project ZIP.

## Test

Run the API, then the Vite frontend. Sign in, open the scanner, choose a clear meal photo, read and accept the AI-processing notice, and select Analyze Meal. Review the detected foods and portions, make corrections, then use Add to Diary. A scan draft by itself does not create a diary meal.

## Privacy and limitations

The backend checks explicit AI consent, file type/signature, an 8 MB size limit, and a scan rate limit. The image is processed in memory and is not saved as a raw image file by this endpoint. Scan/detection metadata is stored in SQL Server. Avoid photos containing faces, IDs, receipts, screens, or other personal information. Use food-only demo photos.

Gemini estimates are not exact nutrition measurements. A photo cannot reveal hidden ingredients, recipe quantities, oil, sugar, sauces, or an exact edible weight. The review screen must be used to correct the result. When a matching imported PhilFCT food record is unavailable, the item is explicitly treated as a Gemini estimate. Only import PhilFCT data that you are authorized to use; see `PHILFCT-IMPORT-GUIDE.md`.

Gemini quotas and data-use terms depend on the project, model, and tier and can change. Check AI Studio for the limits and terms on the key you are using. Manual food search and entry remain available when no key is configured or Gemini is unavailable.
