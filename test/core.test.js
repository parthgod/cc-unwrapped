import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run, fixture, BIN } from './helpers.js';

test('range in the embedded JSON matches the fixture, in local dates', () => {
  const r = run(fixture('core'));
  assert.equal(r.status, 0, r.text);
  // 2026-11-03T20:30Z is 4-Nov 02:00 in Asia/Kolkata; the system record on 1-Dec is ignored.
  assert.deepEqual(r.stats.range, { first: '2026-11-04', last: '2026-11-06', daysKept: 3 });
});

test('done line reports skipped lines for a fixture with one malformed line', () => {
  const r = run(fixture('core'));
  assert.match(r.stdout, /Done: 2 files in \d+\.\ds, skipped 1 lines/);
  assert.equal(r.stats.skipped.lines, 1);
});

test('empty and missing directories exit 1 with the no-transcripts message and write no file', () => {
  for (const dir of [fixture('empty'), fixture('does-not-exist')]) {
    const r = run(dir);
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes(`No Claude Code transcripts found in ${dir}. Use Claude Code for a bit, then come back.`), r.stderr);
    assert.equal(r.html, null);
  }
});

test('local only: no external URLs in the output, node: imports only, no dependencies', () => {
  const { html } = run(fixture('core'));
  assert.doesNotMatch(html, /\b(?:src|href)\s*=\s*["']?\s*https?:\/\//i);
  assert.doesNotMatch(html, /url\(\s*["']?\s*https?:\/\//i);
  assert.doesNotMatch(html, /@import[^;]*https?:\/\//i);
  const src = readFileSync(BIN, 'utf8');
  for (const m of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) assert.match(m[1], /^node:/, `non-node import ${m[1]}`);
  assert.doesNotMatch(src, /\brequire\(|\bimport\(/);
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
});

test('stats JSON escapes every "<" and carries every Stats key', () => {
  const { html, stats } = run(fixture('core'));
  const raw = html.match(/id="stats">([\s\S]*?)<\/script>/)[1];
  assert.ok(!raw.includes('<'));
  for (const k of ['range', 'sessions', 'prompts', 'slashCommands', 'promptsPerDay', 'activeHours', 'peakHour', 'heatmap', 'longestSession', 'longestStreakDays', 'busiestDay', 'tools', 'lines', 'prs', 'languages', 'projects', 'models', 'tokens', 'apiCost', 'words', 'interrupts', 'rejections', 'longestPromptChars', 'archetype', 'roast', 'card', 'comeBackLater', 'skipped']) assert.ok(k in stats, k);
  assert.equal(stats.heatmap.length, 7);
  assert.equal(stats.words.swearsByWeekday.length, 7);
});
