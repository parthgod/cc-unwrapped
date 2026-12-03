import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.js';

// Fixture `edge`: one Prompt "Keep it as a no-op for now, but no.", one claude-sonnet-4-5 message with a
// date suffix (1M in, 100k out), and an empty-file Write create.

test('"no-op" is not the word "no"', () => {
  assert.equal(run(fixture('edge')).stats.words.no, 1);
});

test('creating an empty file adds 0 lines', () => {
  assert.equal(run(fixture('edge')).stats.lines.added, 0);
});

test('a dated 4.x model id is priced from its table row', () => {
  const { apiCost } = run(fixture('edge')).stats;
  assert.equal(apiCost.unpricedModels, 0);
  assert.equal(apiCost.usd, 4.5); // 1M * $3 + 100k * $15
});
