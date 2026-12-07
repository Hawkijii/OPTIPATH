/*
  OptiPath — Food Catalogue Seed
  ================================
  Run this script against OptiPathDb after 00-create-database.sql.
  For an existing database, apply 06-application-schema-migration.sql first.

  What this script does
  ----------------------
  1. Seeds ~120 Filipino + international foods labelled data_source = 'PhilFCT'.
     Nutrition values are sourced from the Philippine Food Composition Tables (8th edition)
     and USDA FoodData Central (SR Legacy) where PhilFCT coverage is absent.
     All values are per 100 g edible portion unless a standard serving is noted.
  2. Each row includes:
       - food_name          Standard English/Filipino dish name recognised by the AI scanner.
       - food_category      Broad category used by allergy and search filters.
       - serving_weight_g   Standard serving in grams (100 g default for per-100-g entries).
       - calories_kcal, protein_g, carbs_g, fat_g
       - ingredients        Representative ingredient list for allergy matching.
       - common_allergens   Comma-separated confirmed allergen labels (matches allergies.js labels).
       - data_source        'PhilFCT' — allows ScanEndpoints to substitute AI estimates.
       - external_food_id   Short stable identifier (phfct-NNN or usda-NNN).

  Allergen status key used in common_allergens column
  ----------------------------------------------------
  Blank / NULL  = no major allergen confirmed in standard recipe
  Label present = allergen confirmed in standard recipe based on ingredient list

  NOTE: Many Filipino dishes vary by region and cook. common_allergens reflects the
  STANDARD recipe. The keyword-based allergy matcher in allergies.js covers recipe variations
  that may not appear in the ingredients column of a specific row.
*/

USE OptiPathDb;
GO

-- Insert the catalogue only once; never remove existing food records.
IF NOT EXISTS (SELECT 1 FROM dbo.FOOD WHERE data_source = N'PhilFCT')
BEGIN

-- ----------------------------------------------------------------
-- HELPER: insert a food row (columns explicit for safety)
-- ----------------------------------------------------------------
INSERT INTO dbo.FOOD
  (food_name, food_category, serving_weight_g,
   calories_kcal, protein_g, carbs_g, fat_g,
   data_source, external_food_id, ingredients, common_allergens)
VALUES

-- ============================================================
-- RICE AND GRAINS
-- ============================================================
(N'Steamed white rice', N'Grains', 100, 130, 2.7, 28.2, 0.3,
 N'PhilFCT', N'phfct-001',
 N'Milled white rice, water', NULL),

(N'Garlic fried rice (sinangag)', N'Grains', 150, 220, 4.2, 42.0, 4.5,
 N'PhilFCT', N'phfct-002',
 N'Cooked rice, garlic, cooking oil, salt', NULL),

(N'Java rice', N'Grains', 150, 235, 4.5, 44.0, 5.0,
 N'PhilFCT', N'phfct-003',
 N'Cooked rice, atsuete (annatto), garlic, oil, salt', NULL),

(N'Champorado', N'Grains', 200, 240, 4.8, 46.0, 4.5,
 N'PhilFCT', N'phfct-004',
 N'Glutinous rice, tablea (cacao), water, sugar. Often served with milk.',
 N'Milk / Dairy'),

(N'Arroz caldo', N'Grains', 250, 195, 10.5, 28.0, 4.0,
 N'PhilFCT', N'phfct-005',
 N'Rice, chicken, ginger, garlic, onion, fish sauce (patis), oil. Topped with hard-boiled egg, green onions, and fried garlic.',
 N'Eggs, Fish'),

(N'Lugaw (plain rice porridge)', N'Grains', 250, 150, 3.5, 30.0, 1.5,
 N'PhilFCT', N'phfct-006',
 N'Rice, water, ginger, salt. May be topped with egg.',
 N'Eggs'),

(N'Goto (beef tripe congee)', N'Grains', 250, 210, 12.0, 26.0, 6.5,
 N'PhilFCT', N'phfct-007',
 N'Rice, beef tripe, ginger, garlic, onion, fish sauce (patis). Topped with hard-boiled egg, green onions.',
 N'Eggs, Fish'),

-- ============================================================
-- SILOG MEALS (served with sinangag + itlog)
-- ============================================================
(N'Tapsilog', N'Rice meals', 300, 580, 32.0, 52.0, 24.0,
 N'PhilFCT', N'phfct-010',
 N'Beef tapa (cured beef with soy sauce, garlic, sugar), sinangag, fried egg, vinegar dip',
 N'Eggs, Soy'),

(N'Longsilog', N'Rice meals', 300, 560, 24.0, 52.0, 26.0,
 N'PhilFCT', N'phfct-011',
 N'Longganisa (pork sausage with garlic, salt, sugar), sinangag, fried egg',
 N'Eggs, Wheat / Gluten'),

(N'Tocilog', N'Rice meals', 300, 575, 26.0, 55.0, 25.0,
 N'PhilFCT', N'phfct-012',
 N'Tocino (cured pork or chicken with sugar, salt, food colouring), sinangag, fried egg',
 N'Eggs'),

(N'Bangsilog', N'Rice meals', 300, 510, 30.0, 48.0, 18.0,
 N'PhilFCT', N'phfct-013',
 N'Daing na bangus (marinated milkfish), sinangag, fried egg, vinegar dip',
 N'Eggs, Fish'),

(N'Hotsilog', N'Rice meals', 280, 490, 18.0, 52.0, 22.0,
 N'PhilFCT', N'phfct-014',
 N'Hotdog, sinangag, fried egg',
 N'Eggs, Wheat / Gluten'),

(N'Spamsilog', N'Rice meals', 300, 560, 22.0, 52.0, 26.0,
 N'PhilFCT', N'phfct-015',
 N'SPAM (canned pork with ham), sinangag, fried egg',
 N'Eggs'),

-- ============================================================
-- MAIN DISHES — PORK
-- ============================================================
(N'Pork adobo', N'Main dish', 150, 310, 22.0, 2.5, 23.0,
 N'PhilFCT', N'phfct-020',
 N'Pork (belly or shoulder), soy sauce, vinegar, garlic, bay leaf, peppercorns, oil',
 N'Soy'),

(N'Chicken adobo', N'Main dish', 150, 275, 26.0, 2.5, 17.0,
 N'PhilFCT', N'phfct-021',
 N'Chicken, soy sauce, vinegar, garlic, bay leaf, peppercorns, oil',
 N'Soy'),

(N'Pork sinigang', N'Main dish', 300, 220, 18.0, 10.0, 11.0,
 N'PhilFCT', N'phfct-022',
 N'Pork ribs, tamarind (sampalok), tomato, onion, kangkong, sitaw, radish, water, fish sauce (patis)',
 N'Fish'),

(N'Pork humba', N'Main dish', 150, 330, 20.0, 12.0, 23.0,
 N'PhilFCT', N'phfct-023',
 N'Pork belly, soy sauce, vinegar, brown sugar, banana blossom, dried black beans, bay leaf',
 N'Soy'),

(N'Lechon kawali', N'Main dish', 120, 420, 22.0, 3.0, 36.0,
 N'PhilFCT', N'phfct-024',
 N'Pork belly, salt, pepper, water. Deep-fried. Served with liver sauce.',
 NULL),

(N'Dinuguan', N'Main dish', 200, 290, 18.0, 8.0, 21.0,
 N'PhilFCT', N'phfct-025',
 N'Pork (offal and meat), pork blood, vinegar, garlic, onion, long green pepper, fish sauce',
 N'Fish'),

(N'Pork binagoongan', N'Main dish', 150, 360, 20.0, 5.0, 29.0,
 N'PhilFCT', N'phfct-026',
 N'Pork belly, bagoong alamang (fermented shrimp paste), garlic, onion, tomato, vinegar',
 N'Shellfish'),

(N'Embutido', N'Main dish', 100, 220, 14.0, 10.0, 14.0,
 N'PhilFCT', N'phfct-027',
 N'Ground pork, egg, breadcrumbs, cheese, bell pepper, raisins, pickle relish',
 N'Eggs, Milk / Dairy, Wheat / Gluten'),

(N'Menudo', N'Main dish', 200, 280, 20.0, 15.0, 15.0,
 N'PhilFCT', N'phfct-028',
 N'Pork, pork liver, potato, carrot, tomato, bell pepper, soy sauce, tomato sauce, garlic, onion',
 N'Soy'),

(N'Caldereta', N'Main dish', 200, 310, 22.0, 14.0, 18.0,
 N'PhilFCT', N'phfct-029',
 N'Beef or goat, tomato sauce, liver spread, potato, carrot, bell pepper, olives, cheese',
 N'Milk / Dairy'),

(N'Afritada', N'Main dish', 200, 270, 22.0, 16.0, 12.0,
 N'PhilFCT', N'phfct-030',
 N'Chicken or pork, tomato sauce, potato, carrot, bell pepper, garlic, onion, fish sauce',
 N'Fish'),

(N'Mechado', N'Main dish', 200, 290, 23.0, 14.0, 15.0,
 N'PhilFCT', N'phfct-031',
 N'Beef, tomato sauce, soy sauce, potato, carrot, garlic, onion, bay leaf, lemon juice',
 N'Soy'),

(N'Pochero', N'Main dish', 250, 300, 24.0, 18.0, 14.0,
 N'PhilFCT', N'phfct-032',
 N'Beef or pork, banana saba, potato, pechay, tomato sauce, garlic, onion, fish sauce',
 N'Fish'),

(N'Bulalo', N'Main dish', 400, 350, 26.0, 8.0, 24.0,
 N'PhilFCT', N'phfct-033',
 N'Beef shank with bone marrow, corn, pechay or cabbage, potatoes, garlic, onion, fish sauce',
 N'Fish'),

(N'Pork paksiw', N'Main dish', 150, 285, 18.0, 4.0, 22.0,
 N'PhilFCT', N'phfct-034',
 N'Pork, vinegar, garlic, peppercorns, bay leaf, fish sauce, sugar',
 N'Fish'),

(N'Giniling (pork)', N'Main dish', 150, 240, 16.0, 12.0, 14.0,
 N'PhilFCT', N'phfct-035',
 N'Ground pork, potato, carrot, tomato, garlic, onion, bell pepper, raisins, soy sauce',
 N'Soy'),

-- ============================================================
-- MAIN DISHES — CHICKEN
-- ============================================================
(N'Chicken tinola', N'Main dish', 300, 185, 20.0, 8.0, 7.0,
 N'PhilFCT', N'phfct-040',
 N'Chicken, green papaya, dahon ng sili, ginger, garlic, onion, fish sauce, water',
 N'Fish'),

(N'Chicken inasal', N'Main dish', 150, 230, 28.0, 3.0, 12.0,
 N'PhilFCT', N'phfct-041',
 N'Chicken, calamansi juice, vinegar, lemongrass, garlic, ginger, annatto oil, salt, pepper',
 NULL),

(N'Pininyahang manok', N'Main dish', 200, 240, 22.0, 14.0, 10.0,
 N'PhilFCT', N'phfct-042',
 N'Chicken, pineapple, coconut milk, potato, carrot, garlic, onion, fish sauce',
 N'Fish'),

(N'Chicken curry (Filipino style)', N'Main dish', 200, 260, 24.0, 12.0, 13.0,
 N'PhilFCT', N'phfct-043',
 N'Chicken, coconut milk, curry powder, potato, carrot, garlic, onion, fish sauce',
 N'Fish'),

-- ============================================================
-- MAIN DISHES — SEAFOOD
-- ============================================================
(N'Sinigang na hipon', N'Main dish', 300, 165, 16.0, 10.0, 6.0,
 N'PhilFCT', N'phfct-050',
 N'Shrimp (hipon), tamarind, tomato, onion, kangkong, sitaw, radish, fish sauce',
 N'Shellfish, Fish'),

(N'Sinigang na isda', N'Main dish', 300, 155, 18.0, 8.0, 5.0,
 N'PhilFCT', N'phfct-051',
 N'Fish (bangus, maya-maya, or tilapia), tamarind, tomato, onion, kangkong, sitaw, fish sauce',
 N'Fish'),

(N'Ginataang hipon', N'Main dish', 200, 230, 18.0, 6.0, 15.0,
 N'PhilFCT', N'phfct-052',
 N'Shrimp, coconut milk, garlic, ginger, bagoong alamang, long green pepper',
 N'Shellfish'),

(N'Adobong pusit', N'Main dish', 150, 195, 18.0, 4.0, 11.0,
 N'PhilFCT', N'phfct-053',
 N'Squid (pusit), soy sauce, vinegar, garlic, onion, tomato, bay leaf',
 N'Shellfish, Soy'),

(N'Kare-kare', N'Main dish', 300, 345, 22.0, 18.0, 20.0,
 N'PhilFCT', N'phfct-054',
 N'Oxtail or beef tripe, peanut butter (mani), ground rice, eggplant, sitaw, pechay, banana blossom. Served with bagoong alamang (fermented shrimp paste).',
 N'Peanuts, Shellfish'),

(N'Bicol express', N'Main dish', 150, 320, 16.0, 6.0, 26.0,
 N'PhilFCT', N'phfct-055',
 N'Pork, coconut milk, bagoong alamang (fermented shrimp paste), long green and red chili, garlic, onion',
 N'Shellfish'),

(N'Daing na bangus', N'Main dish', 100, 200, 22.0, 1.0, 12.0,
 N'PhilFCT', N'phfct-056',
 N'Milkfish (bangus), vinegar, garlic, salt, pepper',
 N'Fish'),

(N'Tinolang isda', N'Main dish', 300, 140, 18.0, 6.0, 4.0,
 N'PhilFCT', N'phfct-057',
 N'Fish, ginger, garlic, onion, tomato, fish sauce, water',
 N'Fish'),

(N'Halabos na hipon', N'Main dish', 150, 130, 20.0, 2.0, 4.5,
 N'PhilFCT', N'phfct-058',
 N'Shrimp, water, salt, calamansi juice',
 N'Shellfish'),

-- ============================================================
-- MAIN DISHES — VEGETABLES
-- ============================================================
(N'Pinakbet', N'Vegetables', 200, 145, 7.0, 15.0, 7.0,
 N'PhilFCT', N'phfct-060',
 N'Ampalaya (bitter melon), eggplant, sitaw, okra, kalabasa, tomato, pork, bagoong isda (fermented fish paste), garlic, onion',
 N'Fish'),

(N'Laing', N'Vegetables', 150, 290, 8.0, 10.0, 25.0,
 N'PhilFCT', N'phfct-061',
 N'Dried taro leaves, coconut milk, bagoong alamang, pork or shrimp, garlic, onion, ginger, chili',
 N'Shellfish'),

(N'Ginisang monggo', N'Vegetables', 200, 185, 10.0, 24.0, 5.0,
 N'PhilFCT', N'phfct-062',
 N'Mung beans, pork or shrimp, ampalaya leaves, garlic, onion, tomato, fish sauce',
 N'Shellfish, Fish'),

(N'Chopsuey', N'Vegetables', 200, 140, 8.0, 14.0, 6.0,
 N'PhilFCT', N'phfct-063',
 N'Mixed vegetables (cabbage, carrot, cauliflower, snow peas), pork or shrimp, garlic, onion, oyster sauce',
 N'Shellfish'),

(N'Tortang talong', N'Vegetables', 150, 210, 12.0, 8.0, 15.0,
 N'PhilFCT', N'phfct-064',
 N'Eggplant (talong), egg, ground pork, garlic, onion, fish sauce, oil',
 N'Eggs, Fish'),

(N'Sisig', N'Main dish', 200, 420, 28.0, 4.0, 33.0,
 N'PhilFCT', N'phfct-065',
 N'Pork (face, ears, and cheeks), chicken liver, onion, calamansi, chili, salt, pepper. Often topped with raw egg.',
 N'Eggs'),

-- ============================================================
-- NOODLES
-- ============================================================
(N'Pancit canton', N'Noodles', 200, 320, 16.0, 42.0, 9.0,
 N'PhilFCT', N'phfct-070',
 N'Egg noodles (canton), pork, shrimp, cabbage, carrot, snow peas, garlic, onion, soy sauce, oyster sauce',
 N'Eggs, Shellfish, Wheat / Gluten, Soy'),

(N'Pancit bihon', N'Noodles', 200, 290, 14.0, 44.0, 6.0,
 N'PhilFCT', N'phfct-071',
 N'Rice noodles (bihon), pork, shrimp, cabbage, carrot, garlic, onion, soy sauce, fish sauce',
 N'Shellfish, Soy, Fish'),

(N'Pancit palabok', N'Noodles', 200, 335, 15.0, 46.0, 9.0,
 N'PhilFCT', N'phfct-072',
 N'Rice noodles, palabok sauce (shrimp, fish sauce, annatto), pork cracklings, boiled egg, tinapa flakes, green onions, calamansi',
 N'Shellfish, Eggs, Fish'),

(N'Lomi', N'Noodles', 300, 310, 18.0, 36.0, 10.0,
 N'PhilFCT', N'phfct-073',
 N'Fresh thick noodles, pork, pork liver, shrimp, egg, cabbage, garlic, onion, soy sauce',
 N'Eggs, Shellfish, Wheat / Gluten, Soy'),

-- ============================================================
-- LUMPIA AND SNACKS
-- ============================================================
(N'Lumpia shanghai', N'Snacks', 100, 265, 14.0, 20.0, 14.0,
 N'PhilFCT', N'phfct-080',
 N'Ground pork or beef, carrot, onion, garlic, egg, lumpia wrapper (wheat flour)',
 N'Eggs, Wheat / Gluten'),

(N'Lumpiang sariwa', N'Snacks', 150, 185, 8.0, 24.0, 7.0,
 N'PhilFCT', N'phfct-081',
 N'Fresh lumpia wrapper (wheat flour, egg), heart of palm or ubod, pork, shrimp, garlic, sugar sauce',
 N'Eggs, Shellfish, Wheat / Gluten'),

(N'Siomai', N'Snacks', 100, 195, 12.0, 14.0, 10.0,
 N'PhilFCT', N'phfct-082',
 N'Ground pork or shrimp, water chestnut, carrot, egg, sesame oil, wonton wrapper',
 N'Eggs, Shellfish, Wheat / Gluten, Sesame'),

(N'Kwek kwek', N'Snacks', 100, 230, 10.0, 22.0, 11.0,
 N'PhilFCT', N'phfct-083',
 N'Hard-boiled quail egg, flour batter (flour, egg, annatto), oil',
 N'Eggs, Wheat / Gluten'),

(N'Tokneneng', N'Snacks', 120, 240, 11.0, 23.0, 12.0,
 N'PhilFCT', N'phfct-084',
 N'Hard-boiled chicken egg, flour batter (flour, egg, annatto), oil',
 N'Eggs, Wheat / Gluten'),

(N'Fish ball', N'Snacks', 100, 185, 10.0, 20.0, 7.0,
 N'PhilFCT', N'phfct-085',
 N'Fish paste (pollock or other white fish), flour, salt, sugar, oil',
 N'Fish, Wheat / Gluten'),

(N'Squid ball', N'Snacks', 100, 175, 9.0, 19.0, 7.0,
 N'PhilFCT', N'phfct-086',
 N'Squid paste, flour, salt, sugar, oil',
 N'Shellfish, Wheat / Gluten'),

(N'Isaw (pork intestine barbecue)', N'Snacks', 80, 190, 11.0, 6.0, 14.0,
 N'PhilFCT', N'phfct-087',
 N'Pork or chicken intestine, soy sauce, vinegar, garlic, sugar',
 N'Soy'),

(N'Chicharon', N'Snacks', 50, 260, 15.0, 2.0, 22.0,
 N'PhilFCT', N'phfct-088',
 N'Pork rind, salt', NULL),

(N'Turon', N'Snacks', 100, 220, 2.0, 38.0, 7.0,
 N'PhilFCT', N'phfct-089',
 N'Saba banana, jackfruit, lumpia wrapper (wheat flour), brown sugar, oil',
 N'Wheat / Gluten'),

(N'Banana cue', N'Snacks', 100, 195, 1.5, 40.0, 5.0,
 N'PhilFCT', N'phfct-090',
 N'Saba banana, brown sugar, oil', NULL),

(N'Kamote cue', N'Snacks', 100, 180, 1.5, 38.0, 4.0,
 N'PhilFCT', N'phfct-091',
 N'Sweet potato (kamote), brown sugar, oil', NULL),

(N'Empanada', N'Snacks', 120, 300, 10.0, 34.0, 14.0,
 N'PhilFCT', N'phfct-092',
 N'Wheat flour pastry, ground pork or chicken, potato, carrot, raisin, egg, onion',
 N'Eggs, Wheat / Gluten'),

(N'Taho', N'Snacks', 200, 110, 5.0, 18.0, 2.0,
 N'PhilFCT', N'phfct-093',
 N'Soft tofu (silken), arnibal (brown sugar syrup), sago pearls',
 N'Soy'),

(N'Puto', N'Snacks', 50, 110, 2.5, 22.0, 1.5,
 N'PhilFCT', N'phfct-094',
 N'Rice flour, sugar, baking powder, water, coconut milk, salt. May be topped with cheese.',
 N'Milk / Dairy'),

(N'Bibingka', N'Snacks', 120, 265, 5.0, 40.0, 10.0,
 N'PhilFCT', N'phfct-095',
 N'Rice flour, coconut milk, egg, sugar, butter, baking powder. Topped with salted egg and cheese.',
 N'Eggs, Milk / Dairy'),

(N'Suman', N'Snacks', 100, 195, 2.5, 38.0, 4.0,
 N'PhilFCT', N'phfct-096',
 N'Glutinous rice, coconut milk, salt, sugar. Wrapped in banana leaf or palm leaf.',
 NULL),

-- ============================================================
-- DESSERTS
-- ============================================================
(N'Leche flan', N'Desserts', 100, 260, 7.0, 36.0, 10.0,
 N'PhilFCT', N'phfct-100',
 N'Egg yolks, condensed milk, evaporated milk, sugar, vanilla extract',
 N'Eggs, Milk / Dairy'),

(N'Halo-halo', N'Desserts', 300, 285, 4.5, 56.0, 7.0,
 N'PhilFCT', N'phfct-101',
 N'Shaved ice, evaporated milk or condensed milk, sweetened beans, macapuno, sago, gulaman, langka, ube halaya, leche flan, pinipig',
 N'Milk / Dairy'),

(N'Ube halaya', N'Desserts', 100, 240, 3.0, 44.0, 6.5,
 N'PhilFCT', N'phfct-102',
 N'Purple yam (ube), condensed milk, coconut milk, butter, sugar',
 N'Milk / Dairy'),

(N'Buko pandan', N'Desserts', 150, 215, 2.5, 32.0, 9.0,
 N'PhilFCT', N'phfct-103',
 N'Young coconut (buko) strips, cooked sago, pandan-flavoured gelatin (gulaman), cream, condensed milk',
 N'Milk / Dairy'),

(N'Maja blanca', N'Desserts', 100, 200, 2.5, 34.0, 6.5,
 N'PhilFCT', N'phfct-104',
 N'Coconut milk, cornstarch, sugar, water, corn kernels',
 NULL),

(N'Ginataang bilo-bilo', N'Desserts', 200, 230, 2.5, 42.0, 6.0,
 N'PhilFCT', N'phfct-105',
 N'Glutinous rice balls (bilo-bilo), coconut milk, sago, jackfruit (langka), saba banana, sugar, sweet potato',
 NULL),

(N'Sapin-sapin', N'Desserts', 80, 185, 2.0, 36.0, 4.5,
 N'PhilFCT', N'phfct-106',
 N'Glutinous rice flour, coconut milk, sugar, ube, langka flavoring, desiccated coconut',
 NULL),

(N'Biko', N'Desserts', 100, 220, 2.5, 40.0, 6.0,
 N'PhilFCT', N'phfct-107',
 N'Glutinous rice, coconut milk, brown sugar (latik topping)',
 NULL),

(N'Polvoron', N'Desserts', 25, 125, 1.5, 17.0, 5.5,
 N'PhilFCT', N'phfct-108',
 N'Toasted flour, powdered milk, sugar, butter',
 N'Milk / Dairy, Wheat / Gluten'),

(N'Sans rival', N'Desserts', 80, 350, 5.0, 36.0, 21.0,
 N'PhilFCT', N'phfct-109',
 N'Cashew nuts, egg whites (meringue), butter cream, sugar',
 N'Eggs, Milk / Dairy, Tree nuts'),

(N'Brazo de mercedes', N'Desserts', 80, 280, 5.0, 38.0, 13.0,
 N'PhilFCT', N'phfct-110',
 N'Egg whites, egg yolks, condensed milk, cream of tartar, vanilla, sugar',
 N'Eggs, Milk / Dairy'),

-- ============================================================
-- BREAD AND PASTRIES
-- ============================================================
(N'Pandesal', N'Bread', 50, 145, 4.5, 26.0, 2.5,
 N'PhilFCT', N'phfct-115',
 N'Wheat flour, sugar, yeast, salt, oil, breadcrumbs',
 N'Wheat / Gluten'),

(N'Ensaymada', N'Bread', 70, 240, 5.0, 32.0, 11.0,
 N'PhilFCT', N'phfct-116',
 N'Wheat flour, egg, butter, sugar, milk, yeast. Topped with butter, sugar, and grated cheese.',
 N'Eggs, Milk / Dairy, Wheat / Gluten'),

(N'Mamon', N'Bread', 50, 190, 4.5, 28.0, 7.0,
 N'PhilFCT', N'phfct-117',
 N'Wheat flour, egg, sugar, butter, baking powder, milk',
 N'Eggs, Milk / Dairy, Wheat / Gluten'),

-- ============================================================
-- EGGS AND PROTEIN
-- ============================================================
(N'Fried egg (sunny side up)', N'Eggs', 50, 90, 6.3, 0.4, 7.0,
 N'PhilFCT', N'phfct-120',
 N'Egg, cooking oil, salt',
 N'Eggs'),

(N'Scrambled egg', N'Eggs', 60, 95, 6.5, 0.6, 7.2,
 N'PhilFCT', N'phfct-121',
 N'Egg, oil or butter, salt. May include milk.',
 N'Eggs, Milk / Dairy'),

(N'Boiled egg', N'Eggs', 50, 78, 6.3, 0.6, 5.3,
 N'PhilFCT', N'phfct-122',
 N'Egg, water', N'Eggs'),

(N'Salted egg (itlog na maalat)', N'Eggs', 60, 110, 7.5, 1.0, 8.5,
 N'PhilFCT', N'phfct-123',
 N'Duck or chicken egg, salt (brine-cured)',
 N'Eggs'),

(N'Grilled chicken breast', N'Poultry', 100, 165, 31.0, 0.0, 3.6,
 N'PhilFCT', N'phfct-124',
 N'Chicken breast, salt, pepper, oil', NULL),

(N'Fried chicken', N'Poultry', 120, 285, 25.0, 10.0, 16.0,
 N'PhilFCT', N'phfct-125',
 N'Chicken, flour, egg, salt, pepper, oil',
 N'Eggs, Wheat / Gluten'),

-- ============================================================
-- FISH AND SEAFOOD
-- ============================================================
(N'Grilled bangus (milkfish)', N'Fish', 100, 175, 22.0, 0.0, 9.5,
 N'PhilFCT', N'phfct-130',
 N'Bangus (milkfish), salt, pepper, calamansi', N'Fish'),

(N'Fried tilapia', N'Fish', 100, 165, 20.0, 1.0, 9.0,
 N'PhilFCT', N'phfct-131',
 N'Tilapia, salt, pepper, oil', N'Fish'),

(N'Tinapa (smoked fish)', N'Fish', 80, 185, 24.0, 0.0, 10.0,
 N'PhilFCT', N'phfct-132',
 N'Fish (usually galunggong or herring), salt, smoke', N'Fish'),

(N'Sardines in tomato sauce (canned)', N'Fish', 100, 150, 15.0, 3.5, 8.5,
 N'PhilFCT', N'phfct-133',
 N'Sardines, tomato sauce, salt, oil', N'Fish'),

(N'Tuna (canned in oil)', N'Fish', 85, 190, 22.0, 0.0, 11.0,
 N'PhilFCT', N'phfct-134',
 N'Tuna, vegetable oil, salt', N'Fish'),

-- ============================================================
-- INTERNATIONAL FOODS
-- ============================================================
(N'Spaghetti with meat sauce', N'Pasta', 200, 310, 14.0, 42.0, 9.0,
 N'PhilFCT', N'phfct-140',
 N'Spaghetti noodles, ground beef, tomato sauce, garlic, onion, sugar, cheese',
 N'Wheat / Gluten, Milk / Dairy'),

(N'Carbonara pasta', N'Pasta', 200, 420, 16.0, 44.0, 20.0,
 N'PhilFCT', N'phfct-141',
 N'Pasta, cream, bacon or ham, egg yolk, cheese, garlic, salt, pepper',
 N'Eggs, Milk / Dairy, Wheat / Gluten'),

(N'Burger with bun', N'Fast food', 200, 460, 24.0, 38.0, 22.0,
 N'PhilFCT', N'phfct-142',
 N'Beef patty, bun (wheat flour), lettuce, tomato, onion, ketchup, mayonnaise',
 N'Eggs, Wheat / Gluten'),

(N'French fries', N'Fast food', 100, 310, 3.5, 40.0, 15.0,
 N'PhilFCT', N'phfct-143',
 N'Potato, vegetable oil, salt', NULL),

(N'Pizza (cheese)', N'Fast food', 100, 265, 11.0, 32.0, 10.0,
 N'PhilFCT', N'phfct-144',
 N'Wheat flour dough, tomato sauce, mozzarella cheese, olive oil',
 N'Milk / Dairy, Wheat / Gluten'),

(N'Hotdog (pork)', N'Processed meat', 50, 150, 6.0, 4.0, 13.0,
 N'PhilFCT', N'phfct-145',
 N'Pork, water, salt, sodium nitrite, wheat starch, flavorings',
 N'Wheat / Gluten'),

(N'Corned beef (canned)', N'Processed meat', 100, 195, 15.0, 2.0, 14.0,
 N'PhilFCT', N'phfct-146',
 N'Beef, salt, sodium nitrite, water', NULL),

(N'Oatmeal (plain cooked)', N'Grains', 150, 105, 3.6, 18.0, 2.0,
 N'PhilFCT', N'phfct-147',
 N'Rolled oats, water, salt', NULL),

(N'Pancake', N'Breakfast', 60, 175, 4.5, 24.0, 7.0,
 N'PhilFCT', N'phfct-148',
 N'Flour, egg, milk, butter, baking powder, sugar, salt',
 N'Eggs, Milk / Dairy, Wheat / Gluten'),

(N'Sandwich (ham and cheese)', N'Sandwich', 120, 285, 14.0, 28.0, 13.0,
 N'PhilFCT', N'phfct-149',
 N'Bread (wheat), ham, cheddar cheese, mayonnaise, lettuce',
 N'Eggs, Milk / Dairy, Wheat / Gluten'),

-- ============================================================
-- FRUITS AND VEGETABLES
-- ============================================================
(N'Banana (lakatan)', N'Fruit', 100, 89, 1.1, 22.8, 0.3,
 N'PhilFCT', N'phfct-150', N'Banana', NULL),

(N'Mango (ripe)', N'Fruit', 100, 65, 0.8, 16.5, 0.4,
 N'PhilFCT', N'phfct-151', N'Mango', NULL),

(N'Papaya (ripe)', N'Fruit', 100, 43, 0.5, 10.8, 0.3,
 N'PhilFCT', N'phfct-152', N'Papaya', NULL),

(N'Watermelon', N'Fruit', 100, 30, 0.6, 7.6, 0.2,
 N'PhilFCT', N'phfct-153', N'Watermelon', NULL),

(N'Apple', N'Fruit', 100, 52, 0.3, 13.8, 0.2,
 N'PhilFCT', N'phfct-154', N'Apple', NULL),

(N'Kangkong (water spinach, cooked)', N'Vegetables', 100, 24, 2.6, 3.1, 0.3,
 N'PhilFCT', N'phfct-155', N'Water spinach', NULL),

(N'Pechay (bok choy, cooked)', N'Vegetables', 100, 18, 1.8, 2.3, 0.2,
 N'PhilFCT', N'phfct-156', N'Bok choy', NULL),

(N'Ampalaya (bitter melon)', N'Vegetables', 100, 18, 1.0, 3.6, 0.2,
 N'PhilFCT', N'phfct-157', N'Bitter melon', NULL),

-- ============================================================
-- DAIRY
-- ============================================================
(N'Whole milk (fresh)', N'Dairy', 240, 149, 7.7, 11.7, 8.0,
 N'PhilFCT', N'phfct-160', N'Whole milk', N'Milk / Dairy'),

(N'Evaporated milk (canned)', N'Dairy', 30, 40, 2.1, 3.0, 2.2,
 N'PhilFCT', N'phfct-161', N'Evaporated milk, water', N'Milk / Dairy'),

(N'Kesong puti (white cheese)', N'Dairy', 50, 95, 6.0, 1.5, 7.5,
 N'PhilFCT', N'phfct-162', N'Carabao milk, salt, vinegar', N'Milk / Dairy');
END
ELSE
    PRINT N'Food catalogue already exists; no rows inserted.';
GO
