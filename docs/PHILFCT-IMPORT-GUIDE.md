# PhilFCT data import guide for OptiPath

## What is verified

The DOST-FNRI PhilFCT website describes a Philippine food-composition resource containing information for about 1,500 commonly consumed foods. It supports searching using English, Filipino, scientific, and other alternate names, and lists downloadable/printable individual Food Reports.

The public landing page does not document a developer API or a bulk export endpoint. Do not scrape the website or assume the individual report download feature grants permission to bulk-republish its data inside another application. Ask FNRI about permitted use, attribution, and bulk data access first:

- Email shown by FNRI: `fqss.nfrdd@fnri.dost.gov.ph`
- Phone shown by FNRI: `837-8113 local 310`

## How OptiPath is prepared for PhilFCT

The current database already has `dbo.FOOD` with these relevant fields:

- `food_name`
- `food_category`
- `serving_weight_g`
- `calories_kcal`
- `protein_g`
- `carbs_g`
- `fat_g`
- `data_source`
- `external_food_id`

The scanner patch looks for an exact `FOOD.food_name` match with `data_source = 'PhilFCT'`. When an exact match exists, it uses the catalogue nutrient values and scales them by the AI-estimated visible portion weight. It deliberately does not fuzzy-match similar dish names because that could assign the wrong recipe's nutrients.

## Data-entry rules

When FNRI permits use and you have an official report/data file:

1. Use the canonical food name shown in the report.
2. Confirm the report's nutrient units and basis. If the report gives values per 100 g, store `serving_weight_g = 100` and the corresponding per-100-g macros. Do not assume all reports use the same basis without checking.
3. Convert energy units only when the report requires it, and document the conversion.
4. Set `data_source = 'PhilFCT'`.
5. Store the official record/report identifier in `external_food_id` only when FNRI provides a stable identifier. Otherwise leave it NULL.
6. Preserve source/attribution details in project documentation.
7. Do not invent missing values or fill missing nutrients with model guesses.

A blank CSV header template is included as `PHILFCT-IMPORT-TEMPLATE.csv`. It contains no invented nutrient values.

## Current fallback

Until verified PhilFCT records are imported, the scanner still works using OptiPath AI image recognition and labels the nutrition as a OptiPath AI visual estimate. That makes the feature testable without pretending its calories/macros are official Philippine reference values.
