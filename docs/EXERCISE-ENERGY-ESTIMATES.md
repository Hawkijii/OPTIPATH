# OptiPath Exercise Energy Estimates

## How estimates work

OptiPath estimates exercise energy on the backend. The user selects an activity, chooses an available effort level, and enters duration. The backend uses the matching MET reference and the user's latest saved body weight. The browser never submits or controls the MET value or calorie result.

The app uses the standard approximation:

`kcal = MET × 3.5 × body weight in kg × duration in minutes ÷ 200`

The result is rounded to a whole kcal and is an estimate, not a direct measurement. Individual energy expenditure varies with fitness, technique, pace, terrain, rest periods, and other factors. Exercise calories are displayed separately and are not added to the food-calorie allowance.

## Activity references

The catalogue uses activity descriptions from the 2024 Adult Compendium of Physical Activities. Different effort options are only shown where distinct published references are available. Some activities use one typical reference rather than invented light/moderate/vigorous tiers. Pickleball uses a single recreational doubles average from a small 2026 study (n=23); treat this as a limited reference, not a universal intensity scale.

| Activity | Effort levels offered | Notes |
|---|---|---|
| Walking | Light / Moderate / Vigorous | Slow, moderate, brisk pace references |
| Running | Light / Moderate / Vigorous | Slow jog, self-selected jog, 6.0–6.3 mph running |
| Cycling | Light / Moderate / Vigorous | Easy, moderate, vigorous self-selected pace |
| Swimming | Light / Moderate / Vigorous | Recreational backstroke, slow freestyle, fast freestyle |
| Hiking | Light / Moderate / Vigorous | Slow hiking, cross-country, hiking with daypack |
| Jump rope | Typical | General rope skipping reference |
| Elliptical trainer | Moderate / Vigorous | Published intensity-specific references |
| Rowing machine | Moderate / Vigorous | Wattage/effort-based references |
| Stair climber | Typical | General stair-treadmill reference |
| Strength training | Light / Moderate / Vigorous | Varied resistance, squats/deadlifts, vigorous bodybuilding |
| Calisthenics | Light / Moderate / Vigorous | Floor-based, moderate bodyweight, vigorous calisthenics |
| Circuit training | Light / Moderate / Vigorous | Light, moderate, vigorous circuit references |
| HIIT | Moderate / Vigorous | Published moderate/vigorous interval references |
| Aerobic dance | Moderate / Vigorous | Low-impact and high-impact aerobic dance references |
| Yoga | Light / Moderate / Vigorous | Hatha, power yoga, high-intensity Hatha |
| Pilates | Light / Moderate | Traditional mat and general Pilates |
| Zumba | Typical | Group-class reference |
| Dancing | Light / Moderate / Vigorous | Slow ballroom, cultural dance, vigorous folk/nightclub dance |
| Badminton | Moderate / Vigorous | Social and competitive match references |
| Basketball | Light / Moderate / Vigorous | Shooting baskets, non-game play, game |
| Pickleball | Typical | Recreational doubles reference from a small study |
| Soccer | Light / Moderate / Vigorous | Walking soccer, casual, competitive |
| Volleyball | Light / Moderate / Vigorous | Non-competitive, general, competitive indoor |
| Tennis | Light / Moderate / Vigorous | Doubles, general moderate, competitive |
| Table tennis | Typical | General table-tennis reference |
| Boxing | Light / Moderate / Vigorous | Punching-bag pace references |
| Other | No estimate | Saved with user-entered activity name; no unsupported estimate is generated |

## Sources

- 2024 Adult Compendium of Physical Activities: https://pacompendium.com/
- 2024 Adult Compendium paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC10818145/
- Fountaine et al. (2026), recreational pickleball energy expenditure: https://doi.org/10.70252/IJES2026714

## Database update

For an existing database, back up `OptiPathDb` then execute `database/07-exercise-intensity-migration.sql`. The migration adds only nullable columns to `EXERCISE_LOG`; existing workout rows are preserved. For a new database, `database/00-create-database.sql` now includes these columns.
