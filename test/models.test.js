import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.js';

// Fixture `models`: msg-1 (claude-opus-5-5) is split over two records in sess-m1 and repeated in sess-m2;
// msg-2 (claude-sonnet-5-5) has no cache_creation split; msg-3 is <synthetic>; msg-4 is a second opus
// message; a Subagent run holds msg-5 on an unpriced model. Four counted messages, usage in thousands.

test('token totals count each message.id once within and across files, Subagent runs included', () => {
  const { tokens } = run(fixture('models')).stats;
  // msg-1 100k/50k/1000k read/200k write; msg-2 200k/100k/0/300k; msg-4 50k/25k; msg-5 400k/100k.
  assert.deepEqual({ ...tokens, cacheHitRate: 0 }, { input: 750000, output: 275000, cacheRead: 1000000, cacheWrite: 500000, cacheHitRate: 0 });
});

test('model shares exclude <synthetic> and are 0-1 fractions of assistant messages', () => {
  const { models } = run(fixture('models')).stats;
  assert.deepEqual(models, [
    { name: 'claude-opus-5-5', share: 0.5 }, { name: 'claude-sonnet-5-5', share: 0.25 }, { name: 'mystery-model-9', share: 0.25 },
  ]);
});

test('cache hit rate is cache read over input plus cache read plus cache write', () => {
  // 1000k / (750k + 1000k + 500k)
  assert.equal(run(fixture('models')).stats.tokens.cacheHitRate, 0.444);
});

test('apiCost prices cache writes per lifetime, falls back to the 5-minute rate, and counts unpriced models', () => {
  const { apiCost } = run(fixture('models')).stats;
  // opus: msg-1 100k*$4 + 50k*$20 + 150k*$5 + 50k*$8 + 1000k*$0.20 = $2.75; msg-4 50k*$4 + 25k*$20 = $0.70.
  // sonnet: 200k*$2 + 100k*$10 + 300k*$2.5 (5-minute fallback) = $2.15. Total $5.60.
  assert.equal(apiCost.usd, 5.6);
  assert.equal(apiCost.unpricedModels, 1);
  assert.match(apiCost.asOf, /^\d{1,2}-[A-Z][a-z]{2}-\d{4}$/);
});
