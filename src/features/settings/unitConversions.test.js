import test from 'node:test';
import assert from 'node:assert/strict';
import {
  energyToDisplay,
  energyToKcal,
  formatEnergy,
  formatWeight,
  heightToCm,
  heightToDisplay,
  weightToDisplay,
  weightToKg,
} from './unitConversions.js';

test('energy conversions use kcal as the canonical value', () => {
  assert.equal(energyToDisplay(2000, 'kJ'), 8368);
  assert.equal(energyToKcal(8368, 'kJ'), 2000);
  assert.equal(energyToKcal(418.4, 'kJ'), 100);
  assert.equal(formatEnergy(250, 'kJ'), '1,046 kJ');
  assert.equal(formatEnergy(250, 'kcal'), '250 kcal');
});

test('weight conversions preserve kilograms as the canonical value', () => {
  assert.equal(Math.round(weightToDisplay(70, 'lb') * 10) / 10, 154.3);
  assert.ok(Math.abs(weightToKg(weightToDisplay(70, 'lb'), 'lb') - 70) < 1e-10);
  assert.equal(formatWeight(70, 'lb'), '154.3 lb');
  assert.equal(formatWeight(70, 'kg'), '70 kg');
});

test('height conversion supports centimeters and feet/inches without changing stored centimeters', () => {
  assert.equal(heightToDisplay(172.72, 'ft/in'), '5 ft 8 in');
  assert.equal(heightToCm('5 ft 8 in', 'ft/in'), 172.72);
  assert.equal(heightToCm("5'8\"", 'ft/in'), 172.72);
  assert.equal(heightToCm('5 ft 12 in', 'ft/in'), null);
});
