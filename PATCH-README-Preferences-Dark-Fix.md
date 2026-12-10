# OptiPath Goals & Preferences Dark Surface Fix

## What this patch changes
- Removes harsh white surfaces from the Weight Loss / Maintain / Muscle Gain selection rows in Dark Mode.
- Styles diet-preference chips and allergy chips for Dark Mode.
- Improves radio indicators, hover/selected states, unit controls and settings dividers.
- Leaves Light Mode, app behavior, API contracts and database unchanged.

## Files
- `src/styles.css` — imports the new stylesheet last so it wins over earlier page rules.
- `src/styles/preferences-theme-fix.css` — new Dark Mode-only overrides.

## Apply
Merge the files into the existing project root. Replace `src/styles.css`, add `src/styles/preferences-theme-fix.css`. Do not replace entire folders. No backend, API or SQL changes.

After applying, restart Vite and test Goals & Preferences in Dark and Light modes. The Light theme should remain visually unchanged.
