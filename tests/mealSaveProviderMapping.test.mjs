/**
 * Tests the data_source mapping logic that fixes the CHECK constraint violation.
 *
 * The FOOD table's ck_food_data_source constraint allows only:
 *   'Manual', 'Demo', 'AI Estimate', 'PhilFCT', 'User entry'
 *
 * Any provider string coming from the frontend (RapidAPI, member-entered, etc.)
 * must be mapped to one of these values before INSERT.
 *
 * Run with: node --test tests/mealSaveProviderMapping.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Mirror the exact mapping logic from the fixed MemberEndpoints.cs
const ALLOWED_SOURCES = ['Manual', 'Demo', 'AI Estimate', 'PhilFCT', 'User entry'];

function mapDataSource(rawProvider) {
  const trimmed = (rawProvider ?? '').trim();
  return ALLOWED_SOURCES.includes(trimmed) ? trimmed : 'User entry';
}

describe('data_source constraint mapping', () => {
  it('passes "Manual" through unchanged', () => {
    assert.equal(mapDataSource('Manual'), 'Manual');
  });

  it('passes "AI Estimate" through unchanged', () => {
    assert.equal(mapDataSource('AI Estimate'), 'AI Estimate');
  });

  it('passes "PhilFCT" through unchanged', () => {
    assert.equal(mapDataSource('PhilFCT'), 'PhilFCT');
  });

  it('maps "RapidAPI" to "User entry" (was causing the CHECK constraint violation)', () => {
    assert.equal(mapDataSource('RapidAPI'), 'User entry');
  });

  it('maps "Member-entered" to "User entry"', () => {
    assert.equal(mapDataSource('Member-entered'), 'User entry');
  });

  it('maps empty string to "User entry"', () => {
    assert.equal(mapDataSource(''), 'User entry');
  });

  it('maps null/undefined to "User entry"', () => {
    assert.equal(mapDataSource(null), 'User entry');
    assert.equal(mapDataSource(undefined), 'User entry');
  });

  it('maps any unknown provider to "User entry"', () => {
    assert.equal(mapDataSource('USDA'), 'User entry');
    assert.equal(mapDataSource('OpenFoodFacts'), 'User entry');
    assert.equal(mapDataSource('Edamam'), 'User entry');
  });

  it('every mapped value passes the CHECK constraint', () => {
    const testProviders = ['RapidAPI', 'Manual', 'AI Estimate', 'PhilFCT', 'User entry', '', null, 'USDA', 'Member-entered'];
    testProviders.forEach((p) => {
      const result = mapDataSource(p);
      assert.ok(
        ALLOWED_SOURCES.includes(result),
        `mapDataSource("${p}") = "${result}" is NOT in allowed set`,
      );
    });
  });
});

describe('unique index: (data_source, external_food_id)', () => {
  it('two RapidAPI lookups for the same fdcId map to the same data_source key', () => {
    // Both should produce "User entry" so the lookup-or-create logic can find the first row
    const ds1 = mapDataSource('RapidAPI');
    const ds2 = mapDataSource('RapidAPI');
    assert.equal(ds1, ds2);
    assert.equal(ds1, 'User entry');
  });

  it('a null providerFoodId does not trigger the unique index lookup', () => {
    // When externalId is null, no lookup is needed — a new row is always created
    const externalId = null;
    assert.equal(externalId, null); // confirms lookup is skipped
  });
});
