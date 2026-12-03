import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, utimesSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, fixture, BIN } from './helpers.js';

test('range in the embedded JSON matches the fixture, in local dates', () => {
  const r = run(fixture('core'));
  assert.equal(r.status, 0, r.text);
  // 2026-11-03T20:30Z is 4-Nov 02:00 in Asia/Kolkata; the system record on 1-Dec is ignored.
  assert.deepEqual(r.stats.range, { first: '2026-11-04', last: '2026-11-06', daysKept: 3 });
});

test('done line counts malformed lines plus drifted records', () => {
  const r = run(fixture('core'));
  assert.match(r.stdout, /Done: 5 files in \d+\.\ds, skipped 2 lines/);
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

test('Prompt and Session counts: compaction summary, isMeta, tool-result-only, image-only, task notice and duplicates are not Prompts', () => {
  const { stats } = run(fixture('core'));
  // Prompts: hello, "fix the bug" (leading whitespace), "run the tests", "resume and continue", "add a test".
  // Sessions: sess-1, sess-2 (resumed, one new Prompt), sess-3; sess-4 only repeats records.
  assert.equal(stats.prompts, 5);
  assert.equal(stats.sessions, 3);
  assert.equal(stats.promptsPerDay, 1.7);
  assert.equal(stats.comeBackLater, false);
});

test('slash commands count in both forms, <command-name> first and <command-message> first', () => {
  assert.equal(run(fixture('core')).stats.slashCommands, 2);
});

test('Interrupts and Rejections count once each, repeats in resumed files excluded', () => {
  const { stats } = run(fixture('core'));
  assert.equal(stats.interrupts, 1);
  assert.equal(stats.rejections, 1);
});

test('a drifted user record is skipped and counted while an unknown record type is ignored', () => {
  const { stats } = run(fixture('core'));
  assert.equal(stats.skipped.records, 1);
  assert.equal(stats.skipped.lines, 1);
});

test('fewer than 3 Sessions sets comeBackLater', () => {
  const { stats } = run(fixture('two-sessions'));
  assert.equal(stats.sessions, 2);
  assert.equal(stats.comeBackLater, true);
});

// Throwaway projects dir: files = [name, jsonl lines, mtime seconds].
// Writes the files under a temp projects dir, calls fn(dir), then removes the dir.
function withProjects(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'ccu-proj-'));
  try {
    mkdirSync(join(dir, '-home-synth-app'));
    for (const [name, lines, mtime] of files) {
      const f = join(dir, '-home-synth-app', name);
      writeFileSync(f, lines.join('\n') + '\n');
      utimesSync(f, mtime, mtime);
    }
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const prompt = (uuid, ts, session) => JSON.stringify({ type: 'user', uuid, timestamp: ts, sessionId: session, cwd: '/home/synth/app', message: { role: 'user', content: 'hello there' } });

test('a repeated uuid keeps the copy from the older file, whatever the file names sort like', () => {
  // a.jsonl is newer and sorts first by name; b.jsonl is older, so its record (2-Nov) is the one kept.
  withProjects([['a.jsonl', [prompt('dup', '2026-11-10T05:00:00.000Z', 'a')], 2000], ['b.jsonl', [prompt('dup', '2026-11-02T05:00:00.000Z', 'b')], 1000]],
    (dir) => assert.equal(run(dir).stats.busiestDay.date, '2026-11-02'));
});

test('an unreadable file is skipped and counted, and the rest of the Wrap is written', { skip: process.getuid?.() === 0 }, () => {
  withProjects([['ok.jsonl', [prompt('u1', '2026-11-02T05:00:00.000Z', 'ok')], 1000], ['locked.jsonl', [prompt('u2', '2026-11-03T05:00:00.000Z', 'locked')], 2000]], (dir) => {
    chmodSync(join(dir, '-home-synth-app', 'locked.jsonl'), 0o000);
    const { status, stats } = run(dir);
    assert.equal(status, 0);
    assert.equal(stats.prompts, 1);
    assert.equal(stats.skipped.records, 1);
  });
});
