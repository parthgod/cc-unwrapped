import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, fixture } from './helpers.js';

// Fixture `roast`: projects bistro and ledger, 6 spicy + 19 calm Prompts, MCP server zorblax, model acme-proxy-gpt.
const FAKE = join(dirname(fileURLToPath(import.meta.url)), 'fake-claude.js');
const FAKE_ROAST = 'You typed WHY in caps 9 times.\nClaude saw </script><script>x and kept going.';
const LONG_RANT = 'no no NO, why did you delete the migration, put it back, this is shit, damn it, I said keep the old columns';
const SPICY_FIRST = ['WHY IS THE BUILD STILL BROKEN wtf!!!', LONG_RANT.slice(0, 80)];

// Runs the CLI on the roast fixture against the fake; returns the run plus each recorded call in order.
function roast(mode = '', extra = []) {
  const dir = mkdtempSync(join(tmpdir(), 'ccu-fake-'));
  const r = run(fixture('roast'), extra, { CC_UNWRAPPED_CLAUDE: FAKE, FAKE_CLAUDE_DIR: dir, FAKE_CLAUDE_MODE: mode });
  const calls = readdirSync(dir).sort().map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
  return { ...r, calls };
}

test('call 1 stdin holds no Snippet text, project name, MCP server name or raw model id', () => {
  const { calls } = roast();
  const call1 = calls[0].stdin;
  const { snippets } = JSON.parse(calls[1].stdin);
  for (const s of snippets) assert.ok(!call1.includes(s), s);
  for (const leak of ['bistro', 'ledger', 'synth', 'zorblax', 'acme', 'proxy', 'claude-', 'snippets']) assert.ok(!call1.toLowerCase().includes(leak), leak);
  const input = JSON.parse(call1);
  assert.ok(input.tools.some((t) => t.name === 'MCP'));
  assert.deepEqual(input.models.map((m) => m.name).sort(), ['Haiku', 'Opus', 'Other', 'Sonnet']);
});

test('call 2 stdin carries the roast input plus the top 20 Snippets, spiciest first, each cut to 80 chars', () => {
  const { calls } = roast();
  const input = JSON.parse(calls[1].stdin);
  assert.deepEqual({ ...input, snippets: undefined }, { ...JSON.parse(calls[0].stdin), snippets: undefined });
  assert.equal(input.snippets.length, 20);
  assert.ok(input.snippets.every((s) => s.length <= 80));
  assert.deepEqual(input.snippets.slice(0, 2).sort(), [...SPICY_FIRST].sort());
  for (const s of ['fuck this flaky test, run it again???', 'damn it, the linter again', 'ffs stop adding comments', 'why is this crap so slow']) assert.ok(input.snippets.slice(0, 6).includes(s), s);
});

test('a successful fake gives a model-written Archetype and the Roast, with the notice and the claude -p flags', () => {
  const { status, text, html, stats, calls } = roast();
  assert.equal(status, 0, text);
  assert.ok(text.includes('Roasting you with Claude (sends 20 short prompt snippets; --no-roast to skip)...'));
  assert.deepEqual(stats.archetype, { title: 'THE CAPS-LOCK POET', cardLine: '25 Prompts, zero chill.', source: 'claude' });
  assert.equal(stats.roast, FAKE_ROAST);
  assert.ok(!html.includes('</script><script>x'));
  assert.equal(calls.length, 2);
  for (const c of calls) {
    const sp = c.args.indexOf('--system-prompt');
    assert.ok(sp >= 0 && c.args[sp + 1].length > 0);
    assert.deepEqual(c.args.filter((_, i) => i !== sp + 1), ['-p', '--safe-mode', '--output-format', 'json', '--tools', '', '--no-session-persistence', '--model', 'sonnet', '--system-prompt']);
    assert.ok(c.cwd.startsWith(tmpdir()) && c.cwd !== process.cwd(), c.cwd);
  }
});

test('--no-roast makes no call and uses the Fallback Archetype', () => {
  const { stats, calls, text } = roast('', ['--no-roast']);
  assert.equal(calls.length, 0);
  assert.equal(stats.archetype.source, 'fallback');
  assert.equal(stats.roast, null);
  assert.ok(!text.includes('Roasting you'));
});

test('non-zero exit, invalid JSON, an over-length Archetype or a missing claude each fall back and still write a Wrap', () => {
  const cases = [['exit', /exited with code 1: error: unknown option --safe-mode/i], ['invalid', /invalid output/], ['long-archetype', /invalid output/]];
  for (const [mode, reason] of cases) {
    const { status, stats, text } = roast(mode);
    assert.equal(status, 0, text);
    assert.equal(stats.archetype.source, 'fallback', mode);
    assert.match(text, reason, mode);
  }
  const missing = run(fixture('roast'), [], { CC_UNWRAPPED_CLAUDE: join(tmpdir(), 'no-such-claude') });
  assert.equal(missing.status, 0);
  assert.equal(missing.stats.archetype.source, 'fallback');
  assert.equal(missing.stats.roast, null);
  assert.equal(missing.text.match(/not installed/g).length, 1, 'one reason line, call 2 is skipped');
});

test('a Card Line repeating a project name gives the Fallback Archetype; the Roast still lands', () => {
  const { stats, text } = roast('project-name');
  assert.equal(stats.archetype.source, 'fallback');
  assert.equal(stats.roast, FAKE_ROAST);
  assert.match(text, /project name/);
});

test('a call-2 reply carrying archetype and cardLine leaves call 1 values in place', () => {
  const { stats } = roast('call2-extra');
  assert.deepEqual(stats.archetype, { title: 'THE CAPS-LOCK POET', cardLine: '25 Prompts, zero chill.', source: 'claude' });
  assert.equal(stats.roast, FAKE_ROAST);
});

test('call 2 failing alone keeps the model-written Archetype with no Roast', () => {
  const { stats } = roast('call2-exit');
  assert.equal(stats.archetype.source, 'claude');
  assert.equal(stats.roast, null);
});

test('a Card Line holding @, a currency sign or the OS username gives the Fallback Archetype', () => {
  for (const mode of ['at-sign', 'rupee', 'username']) {
    const { stats, text } = roast(mode);
    assert.equal(stats.archetype.source, 'fallback', mode);
    assert.equal(stats.roast, FAKE_ROAST, mode);
    assert.match(text, /Archetype: the reply contains/, mode);
  }
});

test('project names match whole words: a project called app does not reject "Happy"', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ccu-fake-'));
  const { stats } = run(fixture('models'), [], { CC_UNWRAPPED_CLAUDE: FAKE, FAKE_CLAUDE_DIR: dir, FAKE_CLAUDE_MODE: 'happy' });
  assert.deepEqual(stats.archetype, { title: 'THE CAPS-LOCK POET', cardLine: 'Happy with 25 Prompts', source: 'claude' });
});

test('the claude child gets no CLAUDECODE or CLAUDE_CODE_* variables except auth and provider ones', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ccu-fake-'));
  run(fixture('roast'), [], { CC_UNWRAPPED_CLAUDE: FAKE, FAKE_CLAUDE_DIR: dir, CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', CLAUDE_CODE_OAUTH_TOKEN: 'synthetic' });
  const [c1, c2] = readdirSync(dir).sort().map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual([c1.claudeEnv, c2.claudeEnv], [['CLAUDE_CODE_OAUTH_TOKEN'], ['CLAUDE_CODE_OAUTH_TOKEN']]);
});
