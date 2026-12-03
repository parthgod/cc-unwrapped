// Shared spawn and parse helpers. Tests drive the CLI process and read what comes out.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const BIN = join(here, '..', 'bin', 'cc-unwrapped.js');
export const fixture = (topic) => join(here, 'fixtures', topic);

// Run the CLI on one fixture projects directory. Returns exit code, terminal text and the parsed Wrap.
export function run(dir, extra = [], env = {}) {
  const outDir = mkdtempSync(join(tmpdir(), 'ccu-'));
  const out = join(outDir, 'wrap.html');
  const r = spawnSync(process.execPath, [BIN, '--dir', dir, '--out', out, '--no-open', ...extra], {
    encoding: 'utf8',
    // A missing claude by default, so no test reaches the real CLI; roast tests point this at the fake.
    env: { ...process.env, TZ: 'Asia/Kolkata', CC_UNWRAPPED_CLAUDE: join(tmpdir(), 'ccu-no-claude'), ...env },
  });
  const html = existsSync(out) ? readFileSync(out, 'utf8') : null;
  rmSync(outDir, { recursive: true, force: true });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, text: r.stdout + r.stderr, html, stats: html && parseStats(html) };
}

export function parseStats(html) {
  const m = html.match(/<script type="application\/json" id="stats">([\s\S]*?)<\/script>/);
  return JSON.parse(m[1]);
}
