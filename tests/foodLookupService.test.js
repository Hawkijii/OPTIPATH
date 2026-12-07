import assert from 'node:assert/strict';
import test from 'node:test';
import { searchNutritionFoods } from '../src/services/nutrition/foodLookupService.js';

const foodRows = Array.from({ length: 4 }, (_, index) => ({
  id: index + 1,
  name: `Test food ${index + 1}`,
  calories: 100,
}));

test('food search reports provider failures and retries instead of caching an empty result', async () => {
  const originalFetch = globalThis.fetch;
  const query = `lookup-failure-${Date.now()}`;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    throw new TypeError('offline');
  };

  try {
    await assert.rejects(searchNutritionFoods(query), /Food search could not reach/);
    assert.equal(requestCount, 2);

    globalThis.fetch = async () => {
      requestCount += 1;
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => foodRows,
      };
    };

    const result = await searchNutritionFoods(query);
    assert.equal(result.items.length, 4);
    assert.equal(result.warning, '');
    assert.equal(requestCount, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('food search returns local matches with a visible warning when external search fails', async () => {
  const originalFetch = globalThis.fetch;
  const query = `lookup-partial-${Date.now()}`;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    if (requestCount === 1) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => foodRows.slice(0, 2),
      };
    }
    throw new TypeError('external provider offline');
  };

  try {
    const result = await searchNutritionFoods(query);
    assert.equal(result.items.length, 2);
    assert.match(result.warning, /External food search is unavailable/);
    assert.equal(requestCount, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
