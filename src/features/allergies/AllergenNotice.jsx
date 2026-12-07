import { TriangleAlert } from 'lucide-react';
import { findPossibleAllergens, hasSavedAllergies } from './allergies.js';
import { buildWarningMessage, warningTitle } from './allergyMessages.js';

// ---------------------------------------------------------------------------
// AllergenNotice — full panel shown below the selected-food list
// ---------------------------------------------------------------------------
export function AllergenNotice({ foods, allergies }) {
  if (!hasSavedAllergies(allergies)) return null;

  const flagged = foods
    .map((item) => {
      const name           = typeof item === 'string' ? item : (item?.name ?? '');
      const ingredients    = typeof item === 'string' ? null : (item?.ingredients ?? null);
      const commonAllergens = typeof item === 'string' ? null : (item?.commonAllergens ?? null);
      const hits           = findPossibleAllergens(name, allergies, ingredients, commonAllergens);
      // Confirmed when we have a verified source: PhilFCT commonAllergens OR an ingredient list
      const confirmed      = hits.length > 0 && Boolean(commonAllergens || ingredients);
      return { name, hits, confirmed };
    })
    .filter((f) => f.hits.length > 0);

  if (flagged.length === 0) return null;

  // If every flagged food is confirmed use "Allergy Warning", otherwise "Allergy Caution".
  const allConfirmed = flagged.every((f) => f.confirmed);

  return (
    <div className="allergen-notice warn" role="alert" aria-live="assertive">
      <TriangleAlert size={18} aria-hidden="true" />
      <div>
        <b>{warningTitle(allConfirmed)}</b>
        <ul>
          {flagged.map((f) => (
            <li key={f.name}>{buildWarningMessage(f.hits, f.confirmed)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// AllergenBadge — compact inline badge on each selected-food row
// ---------------------------------------------------------------------------
export function AllergenBadge({ name, allergies, ingredients = null, commonAllergens = null }) {
  if (!hasSavedAllergies(allergies)) return null;
  const hits      = findPossibleAllergens(name, allergies, ingredients, commonAllergens);
  const confirmed = hits.length > 0 && Boolean(commonAllergens || ingredients);
  if (!hits.length) return null;

  return (
    <span className="allergen-badge">
      <TriangleAlert size={13} aria-hidden="true" />
      {buildWarningMessage(hits, confirmed)}
    </span>
  );
}
