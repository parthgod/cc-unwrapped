// The synthetic sample render: each variant writes a Wrap file whose embedded stats match the sample.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStats } from './helpers.js';
import { variants } from './sample.js';

const script = join(dirname(fileURLToPath(import.meta.url)), 'sample.js');

test('sample command writes four variants whose embedded stats match the sample', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ccu-sample-test-'));
  const r = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(Object.keys(variants), ['sample-full', 'sample-come-back-later', 'sample-no-roast', 'sample-long']);
  for (const [name, stats] of Object.entries(variants)) {
    const html = readFileSync(join(dir, `${name}.html`), 'utf8');
    assert.deepEqual(parseStats(html), stats, name);
  }
});

test('sample variants differ as specified', () => {
  const { 'sample-full': full, 'sample-come-back-later': cbl, 'sample-no-roast': nr, 'sample-long': long } = variants;
  assert.equal(full.comeBackLater, false);
  assert.equal(cbl.comeBackLater, true);
  assert.equal(nr.roast, null);
  assert.equal(long.archetype.title.length, 40);
  assert.equal(long.archetype.cardLine.length, 90);
  assert.equal(long.roast.length, 400);
  assert.equal(long.roast.split('\n').length, 4);
  assert.ok(long.prompts >= 100_000);
  assert.ok(long.projects.every((p) => p.name.length > 40) || long.projects.some((p) => p.name.length > 60));
  for (const v of Object.values(variants)) {
    assert.equal(v.heatmap.length, 7);
    assert.ok(v.heatmap.every((row) => row.length === 24));
    assert.equal(v.card.archetype, v.archetype.title);
  }
});
