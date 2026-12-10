export const DEFAULT_APPEARANCE_PREFERENCES = Object.freeze({
  theme: 'Light',
  text: 'Default',
  contrast: false,
  reduced: true,
});

export function normalizeAppearancePreferences(value = {}) {
  const merged = { ...DEFAULT_APPEARANCE_PREFERENCES, ...(value || {}) };
  return {
    ...merged,
    theme: String(merged.theme ?? 'Light').trim().toLowerCase() === 'dark' ? 'Dark' : 'Light',
    text: ({ default: 'Default', large: 'Large', larger: 'Larger' })[String(merged.text ?? 'Default').trim().toLowerCase()] || 'Default',
    contrast: Boolean(merged.contrast),
    reduced: Boolean(merged.reduced),
  };
}

/**
 * Merge account settings with this browser's saved preference.
 * A non-default local choice is retained when an older/stale server value
 * would otherwise reset that same setting. Server values initialize defaults
 * on a fresh browser and continue to supply settings the user hasn't changed locally.
 */
export function mergeAppearancePreferences(localValue = {}, serverValue = {}) {
  const local = normalizeAppearancePreferences(localValue);
  const server = normalizeAppearancePreferences(serverValue);

  return normalizeAppearancePreferences({
    theme: local.theme === 'Dark' ? local.theme : server.theme,
    text: local.text !== 'Default' ? local.text : server.text,
    contrast: local.contrast ? true : server.contrast,
    reduced: local.reduced === false ? false : server.reduced,
  });
}
