import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.js';

// Fixture `time` (UTC): Session sess-a 3-Nov 20:30-22:00 with a 45-minute gap and three Prompts;
// sess-b 4-Nov 18:00-18:40 with one Prompt before and one after local midnight in Asia/Kolkata;
// sess-c one lone Prompt on 7-Nov local (Asia/Kolkata).

test('active hours drop the 45-minute gap; longest Session is dated by its first local record', () => {
  const { stats } = run(fixture('time'));
  // sess-a: 10 + 10 + 25 = 45 min (the 45-minute gap is dropped); sess-b: 20 + 20 = 40; sess-c: 0.
  assert.equal(stats.activeHours, 1.4);
  assert.deepEqual(stats.longestSession, { minutes: 45, date: '2026-11-04' });
});

test('peak hour and heatmap cell count Prompts by local weekday (Monday first) and hour', () => {
  const { stats } = run(fixture('time'));
  assert.equal(stats.peakHour, 2);
  assert.equal(stats.heatmap.length, 7);
  assert.equal(stats.heatmap[2][2], 2); // Wednesday 02:00 hour, two Prompts
  assert.equal(stats.heatmap[2][3], 1);
  assert.equal(stats.heatmap[2][23], 1);
  assert.equal(stats.heatmap[3][0], 1); // Thursday 00:10
  assert.equal(stats.heatmap[5][2], 1); // Saturday 02:20: three Prompts at hour 2 here, three at hour 15 in New_York
  assert.equal(stats.heatmap.flat().reduce((a, b) => a + b, 0), 6);
});

test('streak spans two consecutive local dates and the busiest day has the most Prompts', () => {
  const { stats } = run(fixture('time'));
  assert.equal(stats.longestStreakDays, 2); // 4-Nov and 5-Nov; 7-Nov stands alone
  assert.deepEqual(stats.busiestDay, { date: '2026-11-04', prompts: 4 });
});

test('a different TZ moves the peak hour', () => {
  const { stats } = run(fixture('time'), [], { TZ: 'America/New_York' });
  assert.equal(stats.peakHour, 15);
  assert.deepEqual(stats.busiestDay, { date: '2026-11-03', prompts: 3 });
});
