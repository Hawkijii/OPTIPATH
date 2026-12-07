function joinAllergens(hits) {
  if (hits.length === 1) return hits[0];
  return hits.slice(0, -1).join(', ') + ' and ' + hits[hits.length - 1];
}

export function buildWarningMessage(hits, confirmed) {
  const list = joinAllergens(hits);
  return confirmed
    ? `Contains ${list}, which you are allergic to.`
    : `May contain ${list}. Check the ingredients before consuming.`;
}

export function warningTitle(confirmed) {
  return confirmed ? '⚠ Allergy Warning' : '⚠ Allergy Caution';
}
