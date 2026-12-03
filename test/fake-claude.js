#!/usr/bin/env node
// Fake `claude` for the roast tests (CC_UNWRAPPED_CLAUDE points here). Call n (by invocation order) records
// { args, cwd, stdin } to $FAKE_CLAUDE_DIR/call-<n>.json and replies like `claude -p --output-format json`.
// FAKE_CLAUDE_MODE: exit (exit 1), invalid (non-JSON), long-archetype, project-name (Card Line names the
// fixture project "bistro"), at-sign / rupee / username / happy (Card Line holds an
// email-like @, a rupee sign, the OS username, or the word "Happy"), call2-extra (call 2 also carries archetype and cardLine), call2-exit (only call 2 fails).
// `node --test` also runs this file bare: with no FAKE_CLAUDE_DIR it exits at once.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { userInfo } from 'node:os';

const dir = process.env.FAKE_CLAUDE_DIR;
if (!dir) process.exit(0);
const mode = process.env.FAKE_CLAUDE_MODE ?? '';
const n = readdirSync(dir).filter((f) => f.startsWith('call-')).length + 1;
writeFileSync(join(dir, `call-${n}.json`), JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), stdin: readFileSync(0, 'utf8'),
  claudeEnv: Object.keys(process.env).filter((k) => k === 'CLAUDECODE' || k.startsWith('CLAUDE_CODE_')) }));

if (mode === 'exit' || (mode === 'call2-exit' && n === 2)) { console.error('error: unknown option --safe-mode'); process.exit(1); }
if (mode === 'invalid') { console.log('this is not json'); process.exit(0); }

const LINES = { 'project-name': 'Shipped Bistro at 4am, again', 'at-sign': 'Mail me at dev@corp.example', rupee: '₹5 lakh of Prompts, nice', username: `Shipped by ${userInfo().username} again`, happy: 'Happy with 25 Prompts' };
const FAKE_ROAST = 'You typed WHY in caps 9 times.\nClaude saw </script><script>x and kept going.';
const reply = n === 1
  ? { archetype: mode === 'long-archetype' ? 'the '.padEnd(41, 'x') : 'the caps-lock poet', cardLine: LINES[mode] ?? '25 Prompts, zero chill.' }
  : { roast: FAKE_ROAST, ...(mode === 'call2-extra' ? { archetype: 'THE HIJACKER', cardLine: 'Call 2 tried to sneak this in.' } : {}) };
// Wrapped in prose and a fence, so the parser's first-{ to last-} rule is exercised.
console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'Here you go:\n```json\n' + JSON.stringify(reply) + '\n```' }));
