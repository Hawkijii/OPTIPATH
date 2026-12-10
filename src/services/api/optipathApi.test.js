import test from 'node:test';
import assert from 'node:assert/strict';
import { api } from './optipathApi.js';

test('problem+json responses expose the human-readable detail', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    title: 'Meal scanner unavailable',
    status: 502,
    detail: 'The scanner could not complete this request.',
  }), {
    status: 502,
    headers: { 'content-type': 'application/problem+json' },
  });

  try {
    const file = new File(['image'], 'meal.jpg', { type: 'image/jpeg' });
    await assert.rejects(
      api.meals.scan(file, 'Upload', { aiConsent: true }),
      (error) => error.status === 502 && error.message === 'The scanner could not complete this request.',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
