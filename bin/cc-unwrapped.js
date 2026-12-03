#!/usr/bin/env node
// cc-unwrapped: the whole node side in one file. Sections: reader, aggregator, roaster, page builder, CLI.
import { parseArgs } from 'node:util';
import { createReadStream, readdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, realpathSync, rmSync, statSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { homedir, tmpdir, userInfo } from 'node:os';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

// ---------------------------------------------------------------------------------------------
// Transcript reader (pipeline stage 1)
// ---------------------------------------------------------------------------------------------

// Session Transcripts sit directly in a project folder; Subagent runs sit under <session>/subagents/.
function discoverTranscripts(projectsDir) {
  const files = [];
  const list = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }) : []);
  for (const proj of list(projectsDir)) {
    if (!proj.isDirectory()) continue;
    const pdir = join(projectsDir, proj.name);
    for (const e of list(pdir)) {
      if (e.isFile() && e.name.endsWith('.jsonl')) files.push({ path: join(pdir, e.name), kind: 'session', project: proj.name });
      else if (e.isDirectory()) {
        for (const s of list(join(pdir, e.name, 'subagents'))) {
          if (s.isFile() && s.name.endsWith('.jsonl')) files.push({ path: join(pdir, e.name, 'subagents', s.name), kind: 'subagent', project: proj.name });
        }
      }
    }
  }
  // Oldest first, so a uuid repeated in a resumed Session's file is kept from the earliest file.
  for (const f of files) f.mtimeMs = statSync(f.path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  return files.sort((a, b) => a.mtimeMs - b.mtimeMs);
}

const READ_TYPES = new Set(['user', 'assistant', 'pr-link']);

// Streams every file line by line. onRecord(rec, file) is called for read record types only; it may
// throw on a drifted shape, which is counted. Unknown record types are ignored, not counted.
async function readTranscripts(files, onRecord, skipped, onProgress) {
  let done = 0;
  for (const file of files) {
    const rl = createInterface({ input: createReadStream(file.path, { encoding: 'utf8' }), crlfDelay: Infinity });
    try {
      for await (const line of rl) {
        if (!line.trim()) continue;
        let rec;
        try { rec = JSON.parse(line); } catch { skipped.lines++; continue; }
        if (rec === null || typeof rec !== 'object' || Array.isArray(rec)) { skipped.lines++; continue; }
        if (!READ_TYPES.has(rec.type)) continue;
        try { onRecord(rec, file); } catch { skipped.records++; }
      }
    } catch { skipped.records++; } // an unreadable or vanished file counts once, as a record
    onProgress(++done, files.length);
  }
}

// ---------------------------------------------------------------------------------------------
// Aggregator (pipeline stage 2): the Stats shape is the contract with the template and the tests
// ---------------------------------------------------------------------------------------------

function emptyStats() {
  return {
    range: { first: '', last: '', daysKept: 0 },
    sessions: 0, prompts: 0, slashCommands: 0, promptsPerDay: 0,
    activeHours: 0, peakHour: 0, heatmap: Array.from({ length: 7 }, () => new Array(24).fill(0)),
    longestSession: { minutes: 0, date: '' },
    longestStreakDays: 0, busiestDay: { date: '', prompts: 0 },
    tools: [],
    lines: { added: 0, removed: 0 }, prs: 0,
    languages: [],
    projects: [],
    models: [],
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cacheHitRate: 0 },
    apiCost: { usd: 0, asOf: '', unpricedModels: 0 },
    words: { please: 0, thanks: 0, no: 0, why: 0, swears: {}, swearsByWeekday: new Array(7).fill(0) },
    interrupts: 0, rejections: 0, longestPromptChars: 0,
    archetype: { title: '', cardLine: '', source: 'fallback' },
    roast: null,
    card: {
      year: 0, archetype: '', cardLine: '', prompts: 0, activeHours: 0, peakHour: 0,
      topTool: '-', topModel: 'Other', linesAdded: 0, linesRemoved: 0,
    },
    comeBackLater: true,
    skipped: { lines: 0, records: 0 },
  };
}

const round3 = (x) => Math.round(x * 1000) / 1000;
// Monday-first weekday, 0-6.
const weekdayIndex = (d) => (d.getDay() + 6) % 7;
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Tracks the first and last local date across read records.
function makeRangeTracker() {
  let first = null, last = null;
  return {
    add(rec) {
      const t = Date.parse(rec.timestamp);
      if (Number.isNaN(t)) throw new Error('bad timestamp');
      if (first === null || t < first) first = t;
      if (last === null || t > last) last = t;
    },
    range() {
      if (first === null) return { first: '', last: '', daysKept: 0 };
      const f = new Date(first), l = new Date(last);
      // Inclusive count of local calendar days, via UTC midnights so DST never shifts it.
      const days = Math.round((Date.UTC(l.getFullYear(), l.getMonth(), l.getDate()) - Date.UTC(f.getFullYear(), f.getMonth(), f.getDate())) / 864e5) + 1;
      return { first: localDate(f), last: localDate(l), daysKept: days };
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Record classifier and core counts
// ---------------------------------------------------------------------------------------------

// Text of a user record: string content, or the text blocks of list content joined by newlines.
// Anything else is a drifted shape and throws, which the reader counts in skipped.records.
function userText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) throw new Error('bad content');
  const parts = [];
  for (const b of content) {
    if (b?.type !== 'text') continue;
    if (typeof b.text !== 'string') throw new Error('bad text block');
    parts.push(b.text);
  }
  return parts.join('\n');
}

const INTERRUPT_PREFIX = '[Request interrupted by user';
const REJECTION_PREFIX = "The user doesn't want to proceed with this tool use.";

function isRejection(content) {
  if (!Array.isArray(content)) return false;
  return content.some((b) => {
    if (b?.type !== 'tool_result') return false;
    const t = typeof b.content === 'string' ? b.content : Array.isArray(b.content) ? b.content.find((x) => x?.type === 'text')?.text : '';
    return typeof t === 'string' && t.startsWith(REJECTION_PREFIX);
  });
}

// Returns null for a duplicate uuid (first seen wins, across all files). Otherwise the record with its
// Session (the Session Transcript path; null in a Subagent run), isPrompt, the Prompt text, and the
// slash / interrupt / rejection flags. Later stat groups read this and never re-classify.
function classifyRecord(rec, file, seen) {
  if (rec.uuid !== undefined) {
    if (seen.has(rec.uuid)) return null;
    seen.add(rec.uuid);
  }
  const c = { rec, file, session: file.kind === 'session' ? file.path : null, isPrompt: false, text: '', slash: false, interrupt: false, rejection: false };
  if (rec.type !== 'user') return c;
  const content = rec.message.content;
  const text = userText(content).trimStart();
  c.slash = text.includes('<command-name>');
  c.interrupt = text.startsWith(INTERRUPT_PREFIX);
  c.rejection = isRejection(content);
  c.isPrompt = c.session !== null && !rec.isMeta && !rec.isSidechain && !rec.isCompactSummary && text !== '' && text[0] !== '<' && text[0] !== '[';
  if (c.isPrompt) c.text = text;
  return c;
}

// The aggregation pass: add() takes every read record, finish() runs once after the last file.
function makeAggregator(stats) {
  const seen = new Set();
  const promptSessions = new Set();
  const st = {
    time: { times: new Map(), days: new Map(), prompted: new Set() },
    work: { tools: new Map(), langs: new Map(), prs: new Set(), cwd: new Map(), prompts: new Map() },
    models: { seen: new Set(), by: new Map() },
    words: {},
    roast: { snippets: [], cwds: new Map() },
  };
  const groups = (c) => { statTime(stats, c, st.time); statWork(stats, c, st.work); statModels(stats, c, st.models); statWords(stats, c, st.words); collectRoastMaterial(c, st.roast); };
  return {
    add(rec, file) {
      const c = classifyRecord(rec, file, seen);
      if (!c) return;
      if (c.isPrompt) { stats.prompts++; promptSessions.add(c.session); }
      if (c.slash) stats.slashCommands++;
      if (c.interrupt) stats.interrupts++;
      if (c.rejection) stats.rejections++;
      groups(c);
    },
    finish() {
      stats.sessions = promptSessions.size;
      stats.promptsPerDay = stats.range.daysKept ? Math.round((stats.prompts / stats.range.daysKept) * 10) / 10 : 0;
      stats.comeBackLater = stats.sessions < 3;
      groups(null);
    },
    // Snippets and every project name stay out of stats, so they can never reach the page.
    roastMaterial: () => ({ snippets: topSnippets(st.roast.snippets), projectNames: [...new Set([...st.roast.cwds.values()].map(projectName).filter(Boolean))] }),
  };
}

// Stat groups: each is called with every non-duplicate classified record, then once with c = null at the
// end of the pass. `st` is the group's own scratch object.

// ---------------------------------------------------------------------------------------------
// Stat group: time
// ---------------------------------------------------------------------------------------------

const SESSION_GAP_MS = 30 * 60 * 1000;

// st.times: Session path -> record timestamps; st.days: local date -> Prompts. Sessions are the ones with a Prompt.
function statTime(stats, c, st) {
  if (c) {
    if (!c.session) return;
    const t = Date.parse(c.rec.timestamp);
    if (Number.isNaN(t)) return;
    if (!st.times.has(c.session)) st.times.set(c.session, []);
    st.times.get(c.session).push(t);
    if (c.isPrompt) {
      st.prompted.add(c.session);
      const d = new Date(t);
      stats.heatmap[weekdayIndex(d)][d.getHours()]++;
      const key = localDate(d);
      st.days.set(key, (st.days.get(key) ?? 0) + 1);
    }
    return;
  }
  let totalMs = 0, best = { ms: -1, first: 0 };
  for (const [session, ts] of st.times) {
    if (!st.prompted.has(session)) continue;
    ts.sort((a, b) => a - b);
    let ms = 0;
    for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] <= SESSION_GAP_MS) ms += ts[i] - ts[i - 1];
    totalMs += ms;
    if (ms > best.ms) best = { ms, first: ts[0] };
  }
  stats.activeHours = Math.round(totalMs / 36e5 * 10) / 10;
  if (best.ms >= 0) stats.longestSession = { minutes: Math.round(best.ms / 6e4), date: localDate(new Date(best.first)) };
  const perHour = new Array(24).fill(0);
  for (const row of stats.heatmap) row.forEach((n, h) => { perHour[h] += n; });
  stats.peakHour = perHour.indexOf(Math.max(...perHour));
  const dates = [...st.days.keys()].sort();
  let run = 0, prev = null;
  for (const k of dates) {
    const [y, m, d] = k.split('-').map(Number);
    const day = Date.UTC(y, m - 1, d) / 864e5;
    run = prev !== null && day - prev === 1 ? run + 1 : 1;
    prev = day;
    if (run > stats.longestStreakDays) stats.longestStreakDays = run;
    if (st.days.get(k) > stats.busiestDay.prompts) stats.busiestDay = { date: k, prompts: st.days.get(k) };
  }
}

// ---------------------------------------------------------------------------------------------
// Stat group: work
// ---------------------------------------------------------------------------------------------

const LANGUAGES = {
  ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', rb: 'Ruby', php: 'PHP', cs: 'C#',
  c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++', swift: 'Swift', sh: 'Shell', bash: 'Shell', zsh: 'Shell',
  md: 'Markdown', json: 'JSON', yml: 'YAML', yaml: 'YAML', toml: 'TOML', html: 'HTML', css: 'CSS', scss: 'CSS',
  sql: 'SQL', vue: 'Vue', svelte: 'Svelte',
};

const topShares = (map, n = 5) => {
  const total = [...map.values()].reduce((a, b) => a + b, 0);
  return [...map].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n)
    .map(([name, v]) => ({ name, share: round3(v / total) }));
};

// The last folder of a Session's first cwd; '' when there is none.
const projectName = (cwd) => cwd.split(/[\\/]/).filter(Boolean).pop() ?? '';

const bump = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);

// st.tools, st.langs: name -> count; st.prs: prUrl set; st.cwd, st.prompts: Session path -> cwd, Prompt count.
function statWork(stats, c, st) {
  if (c) {
    const { rec } = c;
    if (rec.type === 'pr-link') { if (typeof rec.prUrl === 'string') st.prs.add(rec.prUrl); return; }
    if (c.session) {
      if (!st.cwd.has(c.session) && typeof rec.cwd === 'string') st.cwd.set(c.session, rec.cwd);
      if (c.isPrompt) bump(st.prompts, c.session);
    }
    if (rec.type === 'assistant') {
      for (const b of rec.message.content) {
        if (b?.type !== 'tool_use' || typeof b.name !== 'string') continue;
        bump(st.tools, b.name.startsWith('mcp__') ? `MCP: ${b.name.split('__')[1]}` : b.name);
        const path = b.input?.file_path;
        if (typeof path === 'string' && (b.name === 'Edit' || b.name === 'Write' || b.name === 'Read')) {
          const lang = LANGUAGES[path.split('.').pop().toLowerCase()];
          if (lang) bump(st.langs, lang);
        }
      }
    } else if (rec.type === 'user') {
      const r = rec.toolUseResult;
      if (r?.type === 'create' && typeof r.content === 'string') stats.lines.added += r.content === '' ? 0 : r.content.replace(/\n$/, '').split('\n').length;
      else if (Array.isArray(r?.structuredPatch)) {
        for (const h of r.structuredPatch) for (const l of h.lines) { if (l[0] === '+') stats.lines.added++; else if (l[0] === '-') stats.lines.removed++; }
      }
    }
    return;
  }
  stats.tools = topShares(st.tools);
  stats.languages = topShares(st.langs);
  stats.prs = st.prs.size;
  const byName = new Map();
  for (const [session, n] of st.prompts) {
    const name = projectName(st.cwd.get(session) ?? '');
    if (name) byName.set(name, (byName.get(name) ?? 0) + n);
  }
  stats.projects = [...byName].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(([name, prompts]) => ({ name, prompts }));
}

// ---------------------------------------------------------------------------------------------
// Stat group: models
// ---------------------------------------------------------------------------------------------

// API list prices, USD per MTok: [input, output, 5-minute cache write, 1-hour cache write, cache read].
// Taken from the claude-api skill's model table (cached 3-Nov-2026), keyed by model id without a -YYYYMMDD
// suffix. Writes are the skill's stated 1.25x / 2x of input; reads are 0.1x unless the skill states
// otherwise. Haiku 5.5 is priced at its rate for prompts up to 100K tokens (ponytail: the long-prompt
// tier is ignored, so its cost is a floor). The opus-4-5/4-1/4 and sonnet-4-5/4 rows come from the published
// pricing page (3-Dec-2026), not the skill's table. Ids not listed here are unpriced. [to verify] against the
// pricing page before release.
const PRICE_ASOF = '3-Nov-2026';
const PRICES = new Map(Object.entries({
  'claude-fable-5-2': [8, 40, 10, 16, 0.2], 'claude-mythos-5-2': [8, 40, 10, 16, 0.2],
  'claude-fable-5-1': [10, 50, 12.5, 20, 0.25], 'claude-mythos-5-1': [10, 50, 12.5, 20, 0.25],
  'claude-fable-5': [10, 50, 12.5, 20, 1], 'claude-mythos-5': [10, 50, 12.5, 20, 1],
  'claude-opus-5-5': [4, 20, 5, 8, 0.2],
  'claude-opus-5': [5, 25, 6.25, 10, 0.5], 'claude-opus-4-8': [5, 25, 6.25, 10, 0.5],
  'claude-opus-4-7': [5, 25, 6.25, 10, 0.5], 'claude-opus-4-6': [5, 25, 6.25, 10, 0.5],
  'claude-sonnet-5-5': [2, 10, 2.5, 4, 0.1], 'claude-sonnet-5': [2, 10, 2.5, 4, 0.2],
  'claude-sonnet-4-6': [3, 15, 3.75, 6, 0.3], 'claude-sonnet-4-5': [3, 15, 3.75, 6, 0.3], 'claude-sonnet-4': [3, 15, 3.75, 6, 0.3],
  'claude-opus-4-5': [5, 25, 6.25, 10, 0.5], 'claude-opus-4-1': [15, 75, 18.75, 30, 1.5], 'claude-opus-4': [15, 75, 18.75, 30, 1.5],
  'claude-haiku-5-5': [0.1, 0.5, 0.125, 0.2, 0.01], 'claude-haiku-4-5': [1, 5, 1.25, 2, 0.1],
}));

const num = (x) => (Number.isFinite(x) ? x : 0);

// st.seen: message.id set; st.by: model id -> { n, input, output, read, w5, w1h }. The first record seen
// for a message.id supplies its model and usage. Model <synthetic> is excluded. stats.models holds families
// (Opus, Sonnet, Haiku, Other); pricing and unpricedModels keep the raw ids.
function statModels(stats, c, st) {
  if (c) {
    const m = c.rec.type === 'assistant' ? c.rec.message : null;
    if (!m || typeof m.id !== 'string' || typeof m.model !== 'string' || st.seen.has(m.id)) return;
    st.seen.add(m.id);
    if (m.model === '<synthetic>') return;
    const u = m.usage ?? {};
    const cc = u.cache_creation;
    const split = cc && (Number.isFinite(cc.ephemeral_5m_input_tokens) || Number.isFinite(cc.ephemeral_1h_input_tokens));
    const e = st.by.get(m.model) ?? { n: 0, input: 0, output: 0, read: 0, w5: 0, w1h: 0 };
    e.n++; e.input += num(u.input_tokens); e.output += num(u.output_tokens); e.read += num(u.cache_read_input_tokens);
    e.w5 += split ? num(cc.ephemeral_5m_input_tokens) : num(u.cache_creation_input_tokens);
    e.w1h += split ? num(cc.ephemeral_1h_input_tokens) : 0;
    st.by.set(m.model, e);
    return;
  }
  const all = [...st.by];
  const total = all.reduce((a, [, e]) => a + e.n, 0);
  stats.models = mergeShares(all.map(([name, e]) => ({ name, share: e.n / total })), modelFamily)
    .sort((a, b) => b.share - a.share || (a.name < b.name ? -1 : 1));
  const t = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cacheHitRate: 0 };
  let usd = 0, unpriced = 0;
  for (const [name, e] of all) {
    t.input += e.input; t.output += e.output; t.cacheRead += e.read; t.cacheWrite += e.w5 + e.w1h;
    const p = PRICES.get(name.replace(/-\d{8}$/, ''));
    if (!p) { unpriced++; continue; }
    usd += (e.input * p[0] + e.output * p[1] + e.w5 * p[2] + e.w1h * p[3] + e.read * p[4]) / 1e6;
  }
  const denom = t.input + t.cacheRead + t.cacheWrite;
  t.cacheHitRate = denom ? round3(t.cacheRead / denom) : 0;
  stats.tokens = t;
  stats.apiCost = { usd: Math.round(usd * 100) / 100, asOf: PRICE_ASOF, unpricedModels: unpriced };
}

// ---------------------------------------------------------------------------------------------
// Stat group: words
// ---------------------------------------------------------------------------------------------

// Swear list: base word -> regex for it and its variants (fuckwit, fucking, shitty ...). Snippet scoring reuses it.
// "shitake" and the like do not match: each pattern ends at a word boundary after a fixed suffix set.
const SWEARS = {
  fuck: /\bfuck\w*/g,
  shit: /\bshit(?:s|ty|ting|ted)?\b/g,
  wtf: /\bwtf\b/g,
  damn: /\bdamn(?:ed|it)?\b/g,
  crap: /\bcrap(?:py|s)?\b/g,
  bullshit: /\bbullshit\w*/g,
  ffs: /\bffs\b/g,
};
const WORDS = { please: /\bplease\b/g, thanks: /\b(?:thanks|thank you)\b/g, no: /\bno\b(?!-)/g, why: /\bwhy\b/g };
const countMatches = (re, text) => text.match(re)?.length ?? 0;

function statWords(stats, c, st) {
  if (!c || !c.isPrompt) return;
  const text = c.text.toLowerCase();
  for (const k in WORDS) stats.words[k] += countMatches(WORDS[k], text);
  let swears = 0;
  for (const k in SWEARS) {
    const n = countMatches(SWEARS[k], text);
    if (n) { stats.words.swears[k] = (stats.words.swears[k] ?? 0) + n; swears += n; }
  }
  stats.words.swearsByWeekday[weekdayIndex(new Date(c.rec.timestamp))] += swears;
  stats.longestPromptChars = Math.max(stats.longestPromptChars, c.text.length);
}

// ---------------------------------------------------------------------------------------------
// Fallback Archetype rules (pipeline stage 5)
// ---------------------------------------------------------------------------------------------

// Ordered: first match wins, the last always matches. Card Lines use aggregate numbers only (never Prompt
// text or project names) and stay under 90 chars for any realistic count. Titles are at most 40 chars.
const hourLabel = (h) => `${h % 12 || 12}${h < 12 ? 'AM' : 'PM'}`;
const pct = (x) => `${Math.round(x * 100)}%`;
const bashShare = (s) => s.tools.find((t) => t.name === 'Bash')?.share ?? 0;
const swearCount = (s) => Object.values(s.words.swears).reduce((a, b) => a + b, 0);
const FALLBACK_RULES = [
  { title: 'THE 2AM REFACTORER', when: (s) => s.peakHour <= 4,
    line: (s) => `Peak hour ${hourLabel(s.peakHour)}. Go to bed, you feral goblin, the code will still be shit tomorrow.` },
  { title: 'THE DIPLOMAT', when: (s) => s.words.please / s.prompts > 0.1,
    line: (s) => `Said please ${s.words.please}x. It's a language model, you absolute softie.` },
  { title: 'THE BACKSEAT DRIVER', when: (s) => s.sessions > 0 && s.interrupts / s.sessions > 3,
    line: (s) => `${s.interrupts} Interrupts. Let the damn thing finish a sentence for once.` },
  { title: 'THE SHELL GOBLIN', when: (s) => bashShare(s) > 0.5,
    line: (s) => `${pct(bashShare(s))} of your tool calls are Bash. Fuck GUIs, fuck guardrails.` },
  { title: 'THE POTTY MOUTH', when: (s) => swearCount(s) / s.prompts > 0.1,
    line: (s) => `${swearCount(s)} swears in ${s.prompts} Prompts. Your mother would be so fucking proud.` },
  { title: 'THE TRUST-ISSUES TYRANT', when: (s) => s.rejections / s.prompts > 0.15,
    line: (s) => `Rejected ${s.rejections} tool calls. Claude is trying its best, you paranoid prick.` },
  { title: 'THE NOVELIST', when: (s) => s.longestPromptChars > 2000,
    line: (s) => `One ${s.longestPromptChars}-char Prompt. It's a chat box, not your fucking memoir.` },
  { title: 'THE SUSPICIOUSLY NORMAL ONE', when: () => true,
    line: (s) => `${s.prompts} Prompts, no vices. Boring as shit, or hiding something.` },
];

// Needs at least one Prompt: with none, the zeroed stats must not trip a rule (peakHour 0 reads as 12AM).
function fallbackArchetype(stats) {
  if (stats.prompts === 0) return { title: FALLBACK_RULES.at(-1).title, cardLine: 'No Prompts yet. Say something, coward.' };
  const rule = FALLBACK_RULES.find((r) => r.when(stats));
  return { title: rule.title, cardLine: rule.line(stats) };
}

// ---------------------------------------------------------------------------------------------
// Roaster (pipeline stages 3-5)
// ---------------------------------------------------------------------------------------------

// Snippet picker (stage 3). Each swear weighs 3, the ALL-CAPS ratio up to 4, each !!! or ??? 2, each why/no/wtf/again 1,
// plus 1 for a short Prompt (<= 40 chars) that already scored. Ties keep the earlier Prompt.
const SNIPPETS = 20, SNIPPET_CHARS = 80;
const EXASPERATION = /\b(?:why|no|wtf|again)\b/g;
function scorePrompt(text) {
  const lower = text.toLowerCase();
  let score = 0;
  for (const k in SWEARS) score += 3 * countMatches(SWEARS[k], lower);
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 6) score += (4 * letters.replace(/[^A-Z]/g, '').length) / letters.length;
  score += 2 * (countMatches(/!!!/g, text) + countMatches(/\?\?\?/g, text));
  score += countMatches(EXASPERATION, lower);
  if (score > 0 && text.length <= 40) score += 1;
  return score;
}

const bySpice = (a, b) => b.score - a.score || a.i - b.i;
const topSnippets = (list) => list.sort(bySpice).slice(0, SNIPPETS).map((s) => s.text);

// Not a stat group: it writes only to its own st (every Snippet candidate, and each Session's first
// cwd for the call-1 output check), never to stats.
function collectRoastMaterial(c, st) {
  if (!c) return;
  if (c.session && !st.cwds.has(c.session) && typeof c.rec.cwd === 'string') st.cwds.set(c.session, c.rec.cwd);
  if (!c.isPrompt) return;
  st.snippets.push({ score: scorePrompt(c.text), i: st.snippets.length, text: c.text.replace(/\s+/g, ' ').trim().slice(0, SNIPPET_CHARS) });
}

// Roast input: an allowlist of named fields, never "stats minus X". Numbers, built-in tool names (every
// `MCP: <server>` as MCP, anything else as Other), model families (raw ids can be proxy aliases), and the fixed word keys.
const modelFamily = (id) => {
  const f = /opus|sonnet|haiku|fable|mythos/i.exec(id)?.[0].toLowerCase();
  return f ? f[0].toUpperCase() + f.slice(1) : 'Other';
};
function mergeShares(list, nameOf) {
  const m = new Map();
  for (const { name, share } of list) m.set(nameOf(name), (m.get(nameOf(name)) ?? 0) + share);
  return [...m].map(([name, share]) => ({ name, share: round3(share) }));
}
const BUILTIN_TOOLS = new Set(['Bash', 'Read', 'Edit', 'Write', 'MultiEdit', 'Glob', 'Grep', 'LS', 'WebFetch', 'WebSearch', 'Task', 'Agent',
  'TodoWrite', 'NotebookEdit', 'NotebookRead', 'BashOutput', 'KillShell', 'ExitPlanMode', 'Skill', 'SlashCommand']);
const builtinTool = (n) => (BUILTIN_TOOLS.has(n) ? n : 'Other');
const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]));

function roastInput(s) {
  return {
    daysKept: s.range.daysKept,
    ...pick(s, ['sessions', 'prompts', 'slashCommands', 'promptsPerDay', 'activeHours', 'peakHour', 'longestStreakDays', 'prs', 'interrupts', 'rejections', 'longestPromptChars']),
    longestSessionMinutes: s.longestSession.minutes,
    busiestDayPrompts: s.busiestDay.prompts,
    linesAdded: s.lines.added,
    linesRemoved: s.lines.removed,
    tools: mergeShares(s.tools, (n) => (n.startsWith('MCP: ') ? 'MCP' : builtinTool(n))),
    models: s.models,
    tokens: pick(s.tokens, ['input', 'output', 'cacheRead', 'cacheWrite', 'cacheHitRate']),
    apiCostUsd: s.apiCost.usd,
    words: {
      ...pick(s.words, Object.keys(WORDS)),
      swears: Object.fromEntries(Object.keys(SWEARS).map((k) => [k, s.words.swears[k] ?? 0])),
      swearsByWeekday: s.words.swearsByWeekday,
    },
  };
}

// Roaster (stage 4). The prompts ask for tighter targets than the validator allows (28/40, 60/90, 3 lines of 300/4 of 400).
const ROAST_NOTICE = 'Roasting you with Claude (sends 20 short prompt snippets; --no-roast to skip)...';
const ROAST_TIMEOUT_MS = 60_000;
const WRITER = 'You are a savage, foul-mouthed comedy writer for "Claude Code Unwrapped", a Spotify-Wrapped-style recap of one '
  + 'developer\'s Claude Code usage. You are not a coding assistant: use no tools and ask no questions. The user message is JSON '
  + 'of aggregate usage stats: counts, hours, peakHour (0-23, local time), tool and model shares (0-1), token totals, '
  + 'apiCostUsd, word counts, and swearsByWeekday (Monday first). Profanity is welcome. Never use real names of people, '
  + 'companies, products or projects. Money is in US dollars, written with $. Count characters silently before you answer: the reply is exactly one JSON object, '
  + 'sent once, with nothing before or after it and no corrected second version.';
const ARCHETYPE_PROMPT = `${WRITER}
Write their persona title and a one-line roast for their share card.
- archetype: starts with "THE", at most 28 characters, in the style of THE 2AM REFACTORER or THE SHELL GOBLIN.
- cardLine: one sentence of at most 60 characters that mocks them with one specific number from the stats.
Reply with only this JSON object, no other text: {"archetype": "...", "cardLine": "..."}`;
const ROAST_PROMPT = `${WRITER} The JSON also has "snippets": short excerpts of prompts they typed, picked for rage.
Write a short roast.
- roast: at most 3 lines and at most 300 characters in total, lines separated by \\n. Quote or riff on one or two snippets and use one number from the stats. Be brutal and specific.
Reply with only this JSON object, no other text: {"roast": "..."}`;

// One `claude -p` run: argument array (no shell), JSON on stdin, a fresh temp dir as cwd. Returns the object
// parsed from the first "{" to the last "}" of the CLI's `result`; throws with the reason line otherwise.
function askClaude(system, input) {
  const cwd = mkdtempSync(join(tmpdir(), 'cc-unwrapped-'));
  try {
    // A child started inside a Claude Code session would add a session-naming request carrying call 2's stdin.
    // Auth and provider variables stay, or env-authenticated users would always fall back.
    const keep = /^CLAUDE_CODE_(OAUTH_TOKEN|USE_BEDROCK|USE_VERTEX|USE_FOUNDRY)$/;
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => keep.test(k) || (k !== 'CLAUDECODE' && !k.startsWith('CLAUDE_CODE_'))));
    const r = spawnSync(process.env.CC_UNWRAPPED_CLAUDE || 'claude',
      ['-p', '--safe-mode', '--output-format', 'json', '--tools', '', '--no-session-persistence', '--model', 'sonnet', '--system-prompt', system],
      { cwd, env, input: JSON.stringify(input), encoding: 'utf8', timeout: ROAST_TIMEOUT_MS, maxBuffer: 1 << 20, windowsHide: true });
    if (r.error?.code === 'ENOENT') throw Object.assign(new Error('claude is not installed'), { notInstalled: true });
    if (r.error?.code === 'ETIMEDOUT') throw new Error(`claude timed out after ${ROAST_TIMEOUT_MS / 1000}s`);
    if (r.error) throw new Error(`claude failed to start (${r.error.code ?? r.error.message})`);
    if (r.status !== 0) {
      const tail = (r.stderr ?? '').trim().split('\n').pop().trim().slice(0, 160);
      throw new Error(`claude exited with code ${r.status ?? r.signal}${tail ? `: ${tail}` : ''}`);
    }
    let out;
    try {
      const { result } = JSON.parse(r.stdout);
      out = JSON.parse(result.slice(result.indexOf('{'), result.lastIndexOf('}') + 1));
    } catch { throw new Error('invalid output (no JSON object in the reply)'); }
    return out;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

// Whole-word, case-insensitive match of any name of 3+ chars ("app" must not match "happy").
const mentions = (text, names) => names.some((n) => n.length >= 3
  && new RegExp(`(?<![\\p{L}\\p{N}_])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'iu').test(text));
// Claude Code still passes the account email to call 1, so the OS user and home folder names are rejected too.
const identityNames = () => { try { return [userInfo().username, basename(homedir())]; } catch { return [basename(homedir())]; } };

// Model output crosses a trust boundary: types, lengths, and no project name, user name, email or currency
// sign in what can reach the Share Card.
function checkArchetype(out, projectNames) {
  if (typeof out.archetype !== 'string' || typeof out.cardLine !== 'string') throw new Error('invalid output (no archetype or cardLine string)');
  const title = out.archetype.trim().toUpperCase(), cardLine = out.cardLine.trim();
  if (!title || title.length > 40) throw new Error(`invalid output (Archetype ${title.length} chars)`);
  if (!cardLine || cardLine.length > 90) throw new Error(`invalid output (Card Line ${cardLine.length} chars)`);
  const said = `${title}\n${cardLine}`;
  if (/[@₹€£¥]/.test(said)) throw new Error('the reply contains an email or currency sign');
  if (mentions(said, identityNames())) throw new Error('the reply contains a user or folder name');
  if (mentions(said, projectNames)) throw new Error('the reply contains a project name');
  return { title, cardLine, source: 'claude' };
}

function checkRoast(out) {
  if (typeof out.roast !== 'string') throw new Error('invalid output (no roast string)');
  const roast = out.roast.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
  const lines = roast.split('\n').length;
  if (!roast || lines > 4 || roast.length > 400) throw new Error(`invalid output (Roast ${lines} lines, ${roast.length} chars)`);
  return roast;
}

// Call 1 sees the roast input only; call 2 adds the Snippets, and only its `roast` is kept. They fail independently.
function roastWrap(stats, { snippets, projectNames }) {
  const input = roastInput(stats);
  console.error(ROAST_NOTICE);
  try { stats.archetype = checkArchetype(askClaude(ARCHETYPE_PROMPT, input), projectNames); }
  catch (e) {
    console.error(`Archetype: ${e.message}; using the Fallback Archetype.`);
    if (e.notInstalled) return; // one reason line; call 2 would fail the same way
  }
  try { stats.roast = checkRoast(askClaude(ROAST_PROMPT, { ...input, snippets })); }
  catch (e) { console.error(`Roast: ${e.message}; the Wrap goes without one.`); }
}

// ---------------------------------------------------------------------------------------------
// Card builder (after the Roaster, so the final Archetype and Card Line are used)
// ---------------------------------------------------------------------------------------------

// The only input to the Share Card: an allowlist of named fields. MCP tools are skipped (a server name can be
// internal); stats.tools is the top 5, so '-' when it holds no non-MCP tool, and a name outside the built-in list is
// Other. models holds families sorted by share.
function buildCard(s) {
  const tool = s.tools.find((t) => !t.name.startsWith('MCP: '))?.name;
  return {
    year: Number(s.range.last.slice(0, 4)) || 0,
    archetype: s.archetype.title,
    cardLine: s.archetype.cardLine,
    prompts: s.prompts,
    activeHours: s.activeHours,
    peakHour: s.peakHour,
    topTool: tool ? builtinTool(tool) : '-',
    topModel: s.models[0]?.name ?? 'Other',
    linesAdded: s.lines.added,
    linesRemoved: s.lines.removed,
  };
}

// ---------------------------------------------------------------------------------------------
// Page builder (pipeline stage 6)
// ---------------------------------------------------------------------------------------------

// Every "<" in the JSON becomes \u003c so no transcript or model string can close the script tag.
export function buildPage(stats) {
  const template = readFileSync(new URL('./template.html', import.meta.url), 'utf8');
  const json = JSON.stringify(stats).replace(/</g, '\\u003c');
  return template.replace('__STATS_JSON__', () => json);
}

// ---------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------

function openFile(path) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [path]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', path]]
    : ['xdg-open', [path]];
  try {
    const c = spawn(cmd, args, { stdio: 'ignore', detached: true });
    c.on('error', () => {});
    c.unref();
  } catch { /* opening is a convenience; the path is printed anyway */ }
}

async function main() {
  const { values } = parseArgs({
    options: {
      dir: { type: 'string' },
      out: { type: 'string', default: './cc-unwrapped.html' },
      'no-open': { type: 'boolean', default: false },
      'no-roast': { type: 'boolean', default: false },
    },
  });
  const projectsDir = values.dir ?? join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');

  const files = discoverTranscripts(projectsDir);
  if (files.length === 0) {
    console.error(`No Claude Code transcripts found in ${projectsDir}. Use Claude Code for a bit, then come back.`);
    process.exit(1);
  }

  const started = Date.now();
  const stats = emptyStats();
  const rangeTracker = makeRangeTracker();
  const agg = makeAggregator(stats);
  const tty = process.stderr.isTTY;
  const fmt = (n) => n.toLocaleString('en-US');
  let lastDraw = 0;
  const onProgress = (done, total) => {
    if (!tty || (Date.now() - lastDraw < 100 && done < total)) return;
    lastDraw = Date.now();
    process.stderr.write(`\rParsing ${fmt(total)} files... ${fmt(done)}/${fmt(total)}`);
  };
  if (!tty) console.error(`Parsing ${fmt(files.length)} files...`);

  await readTranscripts(files, (rec, file) => {
    if (rec.type !== 'pr-link' || rec.timestamp !== undefined) rangeTracker.add(rec);
    agg.add(rec, file);
  }, stats.skipped, onProgress);
  stats.range = rangeTracker.range();
  agg.finish();
  stats.archetype = { ...fallbackArchetype(stats), source: 'fallback' };
  stats.roast = null;
  if (tty) process.stderr.write('\n');
  if (values['no-roast']) console.error('Roast off (--no-roast): using the Fallback Archetype.');
  else roastWrap(stats, agg.roastMaterial());

  stats.card = buildCard(stats);

  writeFileSync(values.out, buildPage(stats));
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${tty ? '\r' : ''}Done: ${fmt(files.length)} files in ${secs}s, skipped ${fmt(stats.skipped.lines + stats.skipped.records)} lines. Wrote ${values.out}`);
  if (!values['no-open']) openFile(values.out);
}

// Only the entry point runs main; realpath so an npx symlink to the bin still counts.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
}
