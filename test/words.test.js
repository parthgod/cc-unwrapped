import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.js';

// Fixture `words`: one Session. Monday 2-Nov (local, Asia/Kolkata) has the please/thanks/no/why Prompts and
// 4 swears; Wednesday 4-Nov has 3 swears. A compaction summary with a swear and 900+ chars is excluded.

test('word counts are case-insensitive and whole-word ("nobody", "shitake" do not count)', () => {
  const { words } = run(fixture('words')).stats;
  assert.equal(words.please, 2);
  assert.equal(words.thanks, 2); // thanks + thank you
  assert.equal(words.no, 2); // "No." and "no" in the first Prompt; "Nobody" does not count
  assert.equal(words.why, 2);
});

test('swear keys come from the fixed list; "fuckwit" counts under fuck with no new key', () => {
  const { swears } = run(fixture('words')).stats.words;
  assert.deepEqual(swears, { fuck: 2, shit: 1, wtf: 1, damn: 1, crap: 1, bullshit: 1, ffs: 1 });
});

test('swears per local weekday, Monday first', () => {
  const { swearsByWeekday } = run(fixture('words')).stats.words;
  assert.deepEqual(swearsByWeekday, [4, 0, 4, 0, 0, 0, 0]);
});

test('longest Prompt ignores the compaction summary', () => {
  const { stats } = run(fixture('words'));
  assert.equal(stats.longestPromptChars, 'Thanks! Thank you. Nobody knows why; shitake is a mushroom, and a known issue, not a swear.'.length);
});
