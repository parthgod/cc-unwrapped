import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, fixture } from './helpers.js';

// Fixture `work`: Session sess-w1 (Edit with a structuredPatch, Write create, MCP call, three pr-link
// records for two URLs) with a Subagent run holding two Bash calls and an Edit; sess-w2 in the same
// project; lib (2 Prompts); and a project whose cwd ends in "</script><script>x".

test('tool shares count Subagent runs, group MCP tools and keep the top 5', () => {
  const { stats } = run(fixture('work'));
  // 10 tool_use blocks: Bash 3 (one in main, two in the Subagent run), Edit 2, Read 2, Grep 1, Write 1, MCP: github 1.
  // Ties at 1 break by name, so Write drops out of the top 5.
  assert.deepEqual(stats.tools, [
    { name: 'Bash', share: 0.3 }, { name: 'Edit', share: 0.2 }, { name: 'Read', share: 0.2 },
    { name: 'Grep', share: 0.1 }, { name: 'MCP: github', share: 0.1 },
  ]);
});

test('lines add structuredPatch +/- lines, every line of a Write create, and Subagent run patches', () => {
  const { stats } = run(fixture('work'));
  // Edit +2 -1, Write create 3 lines, Subagent Edit +1 -2.
  assert.deepEqual(stats.lines, { added: 6, removed: 3 });
});

test('PRs de-duplicate by prUrl across pr-link records', () => {
  assert.equal(run(fixture('work')).stats.prs, 2);
});

test('languages rank Edit, Write and Read extensions and drop unknown ones', () => {
  const { stats } = run(fixture('work'));
  assert.deepEqual(stats.languages, [
    { name: 'TypeScript', share: 0.5 }, { name: 'Markdown', share: 0.25 }, { name: 'Python', share: 0.25 },
  ]);
});

test('projects rank by Prompt count and are named by the last path segment of the Session cwd', () => {
  const { stats } = run(fixture('work'));
  assert.deepEqual(stats.projects.map((p) => [p.name, p.prompts]), [['app', 3], ['lib', 2], ['script><script>x', 1]]);
});

test('a project name holding script tags survives in the stats JSON and never appears raw in the HTML', () => {
  const { stats, html } = run(fixture('work'));
  assert.ok(stats.projects.some((p) => p.name === 'script><script>x'));
  assert.ok(!html.includes('</script><script>x'));
  assert.ok(!html.includes('<script>x'));
});
