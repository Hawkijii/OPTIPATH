import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAppearancePreferences,
  mergeAppearancePreferences,
} from './appearancePreferences.js';

test('legacy System appearance is normalized to Light', () => {
  assert.deepEqual(normalizeAppearancePreferences({ theme: 'System' }), {
    theme: 'Light', text: 'Default', contrast: false, reduced: true,
  });
});

test('Dark theme and Large/Larger text sizes are preserved', () => {
  assert.equal(normalizeAppearancePreferences({ theme: 'Dark', text: 'Large' }).theme, 'Dark');
  assert.equal(normalizeAppearancePreferences({ theme: 'Light', text: 'Larger' }).text, 'Larger');
});

test('unknown text size falls back to Default without discarding valid preferences', () => {
  assert.deepEqual(normalizeAppearancePreferences({ theme: 'Dark', text: 'Huge', contrast: true }), {
    theme: 'Dark', text: 'Default', contrast: true, reduced: true,
  });
});

test('non-default local preferences are not reset by stale server defaults', () => {
  assert.deepEqual(
    mergeAppearancePreferences(
      { theme: 'Dark', text: 'Large', contrast: true, reduced: false },
      { theme: 'Light', text: 'Default', contrast: false, reduced: true },
    ),
    { theme: 'Dark', text: 'Large', contrast: true, reduced: false },
  );
});

test('server preferences fill default local choices on a fresh browser', () => {
  assert.deepEqual(
    mergeAppearancePreferences(
      { theme: 'Light', text: 'Default', contrast: false, reduced: true },
      { theme: 'Dark', text: 'Larger', contrast: true, reduced: false },
    ),
    { theme: 'Dark', text: 'Larger', contrast: true, reduced: false },
  );
});

test('local text-size choice does not override an independent server theme choice', () => {
  assert.deepEqual(
    mergeAppearancePreferences(
      { theme: 'Light', text: 'Large', contrast: false, reduced: true },
      { theme: 'Dark', text: 'Default', contrast: true, reduced: true },
    ),
    { theme: 'Dark', text: 'Large', contrast: true, reduced: true },
  );
});
