// Synthetic Stats sample and its render command, for viewing and screenshotting every Slide
// before the node-side stats exist. Usage: node test/sample.js <out-dir>
// Writes sample-full.html, sample-come-back-later.html, sample-no-roast.html and sample-long.html.
// No <out-dir> writes to a fresh temp directory (never into the repo; `node --test` runs this file bare).
// All numbers are synthetic (the approved canvas's), never from a transcript.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// Same builder as the CLI's page builder (bin/cc-unwrapped.js buildPage, not exported): inline the
// stats JSON with every "<" as <. The sample test asserts the escaping holds.
export function buildPage(stats) {
  const template = readFileSync(join(here, '..', 'bin', 'template.html'), 'utf8');
  const json = JSON.stringify(stats).replace(/</g, '\\u003c');
  return template.replace('__STATS_JSON__', () => json);
}

// Mon-first 7x24 prompt counts, shaped like the canvas S4 heatmap: night peak at 2am, lighter weekends.
const heatmap = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => {
  const w = d > 4 ? 0.6 : 1;
  const v = 0.95 * w * Math.exp(-((h - 2) ** 2) / 5) + 0.45 * Math.exp(-((h - 15) ** 2) / 12)
    + 0.35 * w * Math.exp(-((h - 10) ** 2) / 6) + 0.08 * Math.sin(d * 7 + h * 3);
  return Math.round(Math.max(0, v) * 20);
}));

export const full = {
  range: { first: '2026-10-15', last: '2026-12-03', daysKept: 50 },
  sessions: 1554, prompts: 4812, slashCommands: 301, promptsPerDay: 98,
  activeHours: 312, peakHour: 2, heatmap,
  longestSession: { minutes: 552, date: '2026-11-04' },
  longestStreakDays: 23, busiestDay: { date: '2026-11-04', prompts: 211 },
  tools: [['Bash', 0.41], ['Read', 0.22], ['Edit', 0.18], ['Grep', 0.09], ['Write', 0.06]].map(([name, share]) => ({ name, share })),
  lines: { added: 48210, removed: 31004 }, prs: 37,
  languages: [['TypeScript', 0.46], ['Python', 0.24], ['Markdown', 0.14], ['JSON', 0.09], ['Shell', 0.07]].map(([name, share]) => ({ name, share })),
  projects: [['synth-app', 2104], ['synth-api', 1311], ['synth-docs', 702], ['synth-infra', 455], ['synth-tools', 240]].map(([name, prompts]) => ({ name, prompts })),
  models: [['Opus', 0.84], ['Sonnet', 0.14], ['Haiku', 0.02]].map(([name, share]) => ({ name, share })),
  tokens: { input: 310_000_000, output: 95_000_000, cacheRead: 41_700_000_000, cacheWrite: 1_250_000_000, cacheHitRate: 0.97 },
  apiCost: { usd: 8214, asOf: '2026-12-03', unpricedModels: 0 },
  words: { please: 312, thanks: 0, no: 188, why: 96, swears: { fuck: 47, shit: 21, damn: 9 }, swearsByWeekday: [2, 4, 6, 14, 11, 7, 3] },
  interrupts: 140, rejections: 58, longestPromptChars: 6420,
  archetype: { title: 'The 2am Refactorer', cardLine: 'Ships at dawn. Regrets at standup.', source: 'claude' },
  roast: 'You once typed "just make it work bro i\'m begging".\nClaude made it work. You did not say thanks.\nThanks, all-time: 0. Fucks: 47.',
  card: {
    year: 2026, archetype: 'The 2am Refactorer', cardLine: 'Ships at dawn. Regrets at standup.',
    prompts: 4812, activeHours: 312, peakHour: 2, topTool: 'Bash', topModel: 'Opus',
    linesAdded: 48210, linesRemoved: 31004,
  },
  comeBackLater: false,
  skipped: { lines: 0, records: 0 },
};

const comeBackLater = {
  ...full, sessions: 2, comeBackLater: true,
  range: { first: '2026-12-02', last: '2026-12-03', daysKept: 2 },
};

const noRoast = {
  ...full, roast: null,
  archetype: { ...full.archetype, source: 'fallback' },
};

const longArchetype = 'The Relentless Midnight Refactoring Machine'.slice(0, 40); // 40 chars
const longCardLine = 'Ships at dawn, regrets at standup, refactors again before the first coffee is even poured.'.slice(0, 90); // 90 chars
const longRoast = [1, 2, 3, 4].map((i) => `Roast line ${i}: you asked for one small change and got a rewrite of the whole module.`.padEnd(i === 4 ? 100 : 99, '.')).join('\n'); // 4 lines, 400 chars
const long = {
  ...full,
  prompts: 482_113, sessions: 154_320, promptsPerDay: 9_642, activeHours: 31_204,
  lines: { added: 4_821_033, removed: 3_100_444 },
  projects: ['synth-' + 'monorepo-with-an-extremely-long-name-'.repeat(2) + 'app', 'synth-' + 'another-very-long-project-directory-name-'.repeat(2) + 'api',
    'synth-short', 'synth-' + 'x'.repeat(60), 'synth-tools'].map((name, i) => ({ name, prompts: 200_000 - i * 40_000 })),
  tokens: { ...full.tokens, cacheRead: 41_700_000_000 },
  archetype: { title: longArchetype, cardLine: longCardLine, source: 'claude' },
  roast: longRoast,
  card: { ...full.card, archetype: longArchetype, cardLine: longCardLine, prompts: 482_113, linesAdded: 4_821_033, linesRemoved: 3_100_444 },
};

export const variants = {
  'sample-full': full,
  'sample-come-back-later': comeBackLater,
  'sample-no-roast': noRoast,
  'sample-long': long,
};

// CLI: writes each variant to <out-dir> and prints the paths.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'ccu-sample-'));
  mkdirSync(dir, { recursive: true });
  for (const [name, stats] of Object.entries(variants)) {
    const file = join(dir, `${name}.html`);
    writeFileSync(file, buildPage(stats));
    console.log(file);
  }
}
