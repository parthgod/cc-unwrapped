#!/usr/bin/env node
// cc-unwrapped: the whole node side in one file. Sections: reader, aggregator, roaster, page builder, CLI.
// Later tickets add one top-level function per stat group (aggregator) and per Slide (template side).
import { parseArgs } from 'node:util';
import { createReadStream, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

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
  return files;
}

const READ_TYPES = new Set(['user', 'assistant', 'pr-link']);

// Streams every file line by line. onRecord(rec, file) is called for read record types only; it may
// throw on a drifted shape, which is counted. Unknown record types are ignored, not counted.
async function readTranscripts(files, onRecord, skipped, onProgress) {
  let done = 0;
  for (const file of files) {
    const rl = createInterface({ input: createReadStream(file.path, { encoding: 'utf8' }), crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line.trim()) continue;
      let rec;
      try { rec = JSON.parse(line); } catch { skipped.lines++; continue; }
      if (rec === null || typeof rec !== 'object' || Array.isArray(rec)) { skipped.lines++; continue; }
      if (!READ_TYPES.has(rec.type)) continue;
      try { onRecord(rec, file); } catch { skipped.records++; }
    }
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
  const st = { time: {}, work: {}, models: {}, words: {} };
  const groups = (c) => { statTime(stats, c, st.time); statWork(stats, c, st.work); statModels(stats, c, st.models); statWords(stats, c, st.words); };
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
  };
}

// Stat groups: each is called with every non-duplicate classified record, then once with c = null at the
// end of the pass. `st` is the group's own scratch object. A later ticket fills only its own function.

// ---------------------------------------------------------------------------------------------
// Stat group: time
// ---------------------------------------------------------------------------------------------

const SESSION_GAP_MS = 30 * 60 * 1000;

// st.times: Session path -> record timestamps; st.days: local date -> Prompts. Sessions are the ones with a Prompt.
function statTime(stats, c, st) {
  if (c) {
    st.times ??= new Map(); st.days ??= new Map(); st.prompted ??= new Set();
    if (!c.session) return;
    const t = Date.parse(c.rec.timestamp);
    if (Number.isNaN(t)) return;
    if (!st.times.has(c.session)) st.times.set(c.session, []);
    st.times.get(c.session).push(t);
    if (c.isPrompt) {
      st.prompted.add(c.session);
      const d = new Date(t);
      stats.heatmap[(d.getDay() + 6) % 7][d.getHours()]++;
      const key = localDate(d);
      st.days.set(key, (st.days.get(key) ?? 0) + 1);
    }
    return;
  }
  if (!st.times) return;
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

function statWork(stats, c, st) {}

// ---------------------------------------------------------------------------------------------
// Stat group: models
// ---------------------------------------------------------------------------------------------

function statModels(stats, c, st) {}

// ---------------------------------------------------------------------------------------------
// Stat group: words
// ---------------------------------------------------------------------------------------------

function statWords(stats, c, st) {}

// ---------------------------------------------------------------------------------------------
// Roaster (pipeline stages 3-5): added by the roast tickets
// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// Page builder (pipeline stage 6)
// ---------------------------------------------------------------------------------------------

// Every "<" in the JSON becomes < so no transcript or model string can close the script tag.
function buildPage(stats) {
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

  writeFileSync(values.out, buildPage(stats));
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${tty ? '\r' : ''}Done: ${fmt(files.length)} files in ${secs}s, skipped ${fmt(stats.skipped.lines)} lines. Wrote ${values.out}`);
  if (!values['no-open']) openFile(values.out);
}

main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
