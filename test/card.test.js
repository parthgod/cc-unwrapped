import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, fixture } from './helpers.js';

// Fixture `card` (Asia/Kolkata): projects orchard and kiln, 3 Prompts (two at 10:xx, one at 14:xx local), tools
// MCP zorblax x4, Bash x3, Edit x1, Opus 3 of 4 messages (a dated id), lines +5 -1, last record 6-Nov-2026.
// Fixture `card-mcp`: one project (tavern), MCP-only tools, a Haiku model.
const FAKE = join(dirname(fileURLToPath(import.meta.url)), 'fake-claude.js');
const withFake = () => ({ CC_UNWRAPPED_CLAUDE: FAKE, FAKE_CLAUDE_DIR: mkdtempSync(join(tmpdir(), 'ccu-fake-')) });

test('card holds the listed fields for the card fixture, with the Archetype and Card Line the Wrap uses', () => {
  const { stats } = run(fixture('card'), [], withFake());
  assert.deepEqual(stats.card, {
    year: 2026, archetype: 'THE CAPS-LOCK POET', cardLine: '25 Prompts, zero chill.', prompts: 3, activeHours: 0.7, peakHour: 10,
    topTool: 'Bash', topModel: 'Opus', linesAdded: 5, linesRemoved: 1,
  });
});

test('card carries the Fallback Archetype and Card Line under --no-roast', () => {
  const { stats } = run(fixture('card'), ['--no-roast']);
  assert.equal(stats.archetype.source, 'fallback');
  assert.equal(stats.card.archetype, stats.archetype.title);
  assert.equal(stats.card.cardLine, stats.archetype.cardLine);
});

test('card topTool is "-" when the top 5 tools are all MCP, and topModel maps another family', () => {
  const { stats } = run(fixture('card-mcp'), ['--no-roast']);
  assert.equal(stats.card.topTool, '-');
  assert.equal(stats.card.topModel, 'Haiku');
});

test('card holds no project name, Snippet, Roast text or MCP server name', () => {
  const { stats } = run(fixture('card'), [], withFake());
  assert.ok(stats.roast && stats.roast.includes('WHY'));
  assert.deepEqual(Object.keys(stats.card), ['year', 'archetype', 'cardLine', 'prompts', 'activeHours', 'peakHour', 'topTool', 'topModel', 'linesAdded', 'linesRemoved']);
  const card = JSON.stringify(stats.card).toLowerCase();
  const leaks = ['orchard', 'kiln', 'zorblax', 'claude-', 'gizmo', 'sprocket', 'lattice', ...stats.roast.toLowerCase().split('\n')];
  for (const leak of leaks) assert.ok(!card.includes(leak), leak);
});

test('a tool name outside the built-in list becomes Other on the card and in call 1', () => {
  const env = withFake();
  const { stats } = run(fixture('card-odd'), [], env);
  assert.equal(stats.card.topTool, 'Other');
  const input = readFileSync(join(env.FAKE_CLAUDE_DIR, 'call-1.json'), 'utf8');
  assert.ok(!input.includes('Zorp9Tool'));
  assert.deepEqual(JSON.parse(JSON.parse(input).stdin).tools.map((t) => t.name).sort(), ['Bash', 'Other']);
});

test('a Fable model id counts as the Fable family on the card', () => {
  assert.equal(run(fixture('card-odd'), ['--no-roast']).stats.card.topModel, 'Fable');
});
