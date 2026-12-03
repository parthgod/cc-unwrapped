import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, fixture } from './helpers.js';

// Fixtures `archetype` (3 Prompts at 02:30-02:40 IST) and `archetype-plain` (3 Prompts at 15:00 IST, no traits).

const wrap = (dir) => run(dir, ['--no-roast']).stats;

// One Session of `n` Prompts at 15:00 IST (a daytime peak, so rule 1 never fires), shaped by opts.
function synth({ n = 10, text = 'do the thing', tool = 'Read', interrupts = 0, rejections = 0 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ccu-arch-'));
  mkdirSync(join(dir, '-home-synth-app'));
  const rows = [];
  let k = 0;
  const user = (i, content) => rows.push({ type: 'user', uuid: `u${i}`, timestamp: `2026-11-10T09:${String(30 + (k++ % 29)).padStart(2, '0')}:00.000Z`, sessionId: 's1', cwd: '/home/synth/app', message: { role: 'user', content } });
  for (let i = 0; i < n; i++) {
    user(`p${i}`, text);
    rows.push({ type: 'assistant', uuid: `a${i}`, timestamp: '2026-11-10T09:59:00.000Z', sessionId: 's1', message: { id: `m${i}`, role: 'assistant', model: 'claude-sonnet-4-5', content: [{ type: 'tool_use', id: `t${i}`, name: tool, input: {} }] } });
  }
  for (let i = 0; i < interrupts; i++) user(`i${i}`, [{ type: 'text', text: '[Request interrupted by user]' }]);
  for (let i = 0; i < rejections; i++) user(`r${i}`, [{ type: 'tool_result', tool_use_id: 't0', is_error: true, content: "The user doesn't want to proceed with this tool use. Rejected." }]);
  writeFileSync(join(dir, '-home-synth-app', 's1.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return dir;
}

test('the archetype fixture lands on THE 2AM REFACTORER with source fallback and no Roast', () => {
  const s = wrap(fixture('archetype'));
  assert.equal(s.peakHour, 2);
  assert.equal(s.archetype.title, 'THE 2AM REFACTORER');
  assert.equal(s.archetype.source, 'fallback');
  assert.equal(s.roast, null);
});

test('a fixture with no rule-specific traits lands on the catch-all', () => {
  const s = wrap(fixture('archetype-plain'));
  assert.equal(s.archetype.title, 'THE SUSPICIOUSLY NORMAL ONE');
  assert.equal(s.archetype.source, 'fallback');
});

test('each rule picks its Archetype, within the length caps, with an aggregate-only Card Line', () => {
  const cases = [
    ['THE DIPLOMAT', { text: 'please do the thing' }],
    ['THE BACKSEAT DRIVER', { interrupts: 4 }],
    ['THE SHELL GOBLIN', { tool: 'Bash' }],
    ['THE POTTY MOUTH', { text: 'fix this shit' }],
    ['THE TRUST-ISSUES TYRANT', { rejections: 2 }],
    ['THE NOVELIST', { text: 'x'.repeat(2001) }],
  ];
  for (const [title, opts] of cases) {
    const { archetype } = wrap(synth(opts));
    assert.equal(archetype.title, title);
    assert.ok(title.length <= 40 && title === title.toUpperCase());
    assert.ok(archetype.cardLine.length > 0 && archetype.cardLine.length <= 90, archetype.cardLine);
    assert.ok(!archetype.cardLine.includes('app') && !archetype.cardLine.includes('do the thing'));
  }
});
