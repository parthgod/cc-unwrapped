# Spec: cc-unwrapped v1

Status: ready-for-agent

## Problem Statement

People who use Claude Code every day have no fun way to see what that usage looked like: how much they prompted, when, what Claude did for them, and how they behaved toward it. The data sits in thousands of JSONL **Transcripts** under `~/.claude/projects`, unreadable by a human. The existing npm packages for this (`cc-wrapped`, `claude-wrapped`, `claude-code-wrapped`, all from Dec-2025) predate the current transcript format, and none is ours to make funny. Parth wants a recap that he and his friends and colleagues can each generate in one command, laugh at, and post as an image, without handing their transcripts to anyone.

## Solution

A zero-dependency Node CLI, `npx cc-unwrapped`. It streams every Transcript on the machine, computes aggregate stats locally, asks the person's own `claude -p` for an **Archetype**, a **Card Line** and a **Roast**, and writes a self-contained HTML **Wrap** that opens in the browser. The Wrap is 15 full-screen story **Slides** in a saturated "Wrapped pop" look with spicy template **Quips**. It ends on a **Share Card** the person downloads as a PNG (9:16 or 1:1) and posts wherever they like. Nothing is uploaded; the Share Card never carries prompt text or project names.

## User Stories

### Running it

1. As a Claude Code user, I want to run one command with nothing to install, so that I get my Wrap in under a minute.
2. As a user, I want the CLI to find my transcripts on its own (`$CLAUDE_CONFIG_DIR/projects`, else `~/.claude/projects`), so that I don't have to know where Claude Code keeps them.
3. As a user on macOS, Linux or Windows, I want the same command to work, so that colleagues on any machine can join in.
4. As a user with gigabytes of transcripts, I want a live progress line while it parses, so that I know it hasn't hung.
5. As a user, I want the Wrap to open in my default browser when it's ready, so that I go straight to the fun part.
6. As a user, I want `--out <path>` and `--no-open`, so that I can control where the file goes and whether a browser launches.
7. As a user, I want a clear terminal message and no HTML when no transcripts are found, so that I know why nothing happened.
8. As a user whose transcripts include malformed lines, drifted records or record types this version doesn't know, I want the odd lines skipped and counted and unknown types ignored, so that one odd line doesn't kill my Wrap.
9. As a user, I want the terminal to tell me before anything is sent to Claude, and that `--no-roast` skips it, so that I know what leaves my machine and can opt out.
10. As a user without `claude` on my PATH, logged out, or at my usage limit, I want the Wrap to finish with a **Fallback Archetype**, so that a failed call never costs me the Wrap.

### Watching the Wrap

11. As a viewer, I want full-screen Slides that advance on tap, click or arrow keys, with a segmented progress bar, so that it feels like a story, not a report.
12. As a viewer, I want to go back a Slide (left tap, left arrow), so that I can re-read a stat I liked.
13. As a viewer, I want the cover to show the real date range of my transcripts and how many days my machine kept, so that I know what the Wrap covers.
14. As a viewer, I want my Prompt and **Session** counts and my per-day average, so that I see the scale of my usage.
15. As a viewer, I want my active hours with Claude, so that I see how much of my life went into it.
16. As a viewer, I want my peak hour and a weekday-by-hour heatmap, so that I find out whether I'm a night owl.
17. As a viewer, I want my longest Session and my longest daily streak, so that I can brag or worry.
18. As a viewer, I want my busiest single day, so that I can remember what went wrong that day.
19. As a viewer, I want my top 5 tools by share, so that I see what Claude actually did for me.
20. As a viewer, I want lines added and removed and PRs opened, so that I see what got shipped.
21. As a viewer, I want my top languages and top projects, with project names blurred until I tap, so that I can screen-record the Wrap without leaking client names.
22. As a viewer, I want my model split, so that I see how much I leaned on Opus versus Sonnet versus Haiku.
23. As a viewer, I want total tokens, cache hit rate, and what it would have cost at API list prices, so that I get the "you'd be broke" moment.
24. As a viewer, I want my "please" and "thanks" counts against my swear counts, so that I see how I really treat Claude.
25. As a viewer, I want my **Interrupt** count, my **Rejection** count, how often I said "no", and my longest Prompt, so that I see my backseat-driving habits.
26. As a viewer, I want an Archetype with a Roast that quotes my own worst Prompts, so that the finale is personal and actually funny.
27. As a viewer, I want spicy, profane, specific Quips on every Slide, so that it's worth sharing.
28. As a viewer with fewer than 3 Sessions, I want a "come back later" Slide and a Share Card, so that the Wrap still makes sense.

### Sharing

29. As a sharer, I want to download the Share Card as a 9:16 PNG for stories and a 1:1 PNG for feeds, so that it fits wherever I post.
30. As a sharer, I want the Share Card to carry the Archetype, Card Line, and headline numbers, so that it reads at a glance.
31. As a sharer, I want a guarantee that the Share Card never shows my Prompt text or project names, so that I can post it at work without checking.
32. As a sharer, I want `npx cc-unwrapped` printed on the card, so that whoever sees it can make their own.
33. As a sharer, I want "not affiliated with Anthropic" on the cover and card, so that nobody mistakes it for an official product.
34. As a friend who saw a card, I want to run the same one command for my own Wrap, so that I can join in without setup.

### Trust

35. As a security-minded colleague, I want the tool to have zero dependencies and make no network calls of its own, so that I can audit one file before running it on my transcripts.
36. As a user, I want my Prompt text and project names never sent to the model call that writes the Share Card, so that card safety doesn't depend on a model following instructions.
37. As a user, I want the Roast calls to leave no new transcript behind, so that running the tool doesn't pollute next year's Wrap.

## Implementation Decisions

### Packaging

- One ESM Node file is the CLI and the whole node side (Node >= 18.11, zero runtime dependencies), exposed as the `cc-unwrapped` bin. The browser side (slide player, card renderer, CSS) is an HTML template inlined into the page. Package name `cc-unwrapped` (free on npm as of 3-Dec-2026), MIT, repo `github.com/parthgod/cc-unwrapped`.
- Flags: `--out <path>` (default `./cc-unwrapped.html`), `--no-open`, `--no-roast`, `--dir <path>` (projects directory override; the test seam uses it, and it helps users with a custom location). Opening uses the platform opener (`open`, `xdg-open`, `start`).
- `CC_UNWRAPPED_CLAUDE` names the executable to run in place of `claude`. Tests point it at a fake.

### Pipeline (logical stages inside the one file)

1. **Transcript reader**: find every `*.jsonl` under the projects directory. A file directly in a project folder is a Session Transcript; a file under `<session>/subagents/` is a **Subagent run**. Stream line by line (no whole-file reads); 4.8 GB on Parth's machine must finish in under 60 s (an audit's plain parse took 18.9 s). Only `user`, `assistant` and `pr-link` records are read; all other record types are ignored. Malformed lines, and read records whose shape fails to parse (each record is handled inside its own try/catch, since shapes drift even within a type), are skipped and counted.
2. **Aggregator**: one pass builds the stats object below. Definitions:
   - **De-duplication is global.** Resumed and forked Sessions copy earlier records into new files: on Parth's machine, 23,050 of 273,434 record `uuid`s and 4,960 of 56,536 assistant `message.id`s appear in more than one file. Every record that has a `uuid` counts once by it across all files (first seen wins); records without a `uuid` (`pr-link` among them) are never de-duplicated this way, and token usage counts once by `message.id` (see Tokens).
   - **Session**: a Session Transcript holding at least one Prompt that was not a duplicate.
   - **Prompt**: a `user` record on a Session (not a Subagent run), not `isMeta`, not `isSidechain`, not `isCompactSummary` (127 compaction summaries on Parth's machine, most over 2,000 chars, would otherwise win longest Prompt), whose text (string content, or `text` blocks in list content) is non-empty after trimming leading whitespace (tool-result-only and image-only records have none) and does not start with `<` (task notifications, command tags, bash-mode output, artifact relays) or `[` (interrupt markers, host notices). Slash commands count separately as `slashCommands`: user records whose text contains `<command-name>` (some start with `<command-message>` instead).
   - **Interrupt**: a user text starting `[Request interrupted by user`.
   - **Rejection**: a `tool_result` whose content starts `The user doesn't want to proceed with this tool use.`
   - **Tokens and models**: from `assistant` records, counted once per `message.id` across all files; the first record seen for an id supplies its `usage` (Claude Code repeats the same `usage` on every content-block record of one message). Model `<synthetic>` is excluded. Subagent runs count toward tokens, models, tools and lines.
   - **Tools**: `tool_use` block names, all sources. MCP tools are grouped as `MCP: <server>`.
   - **Lines added and removed**: from `toolUseResult.structuredPatch` hunks (lines prefixed `+` and `-`), plus all lines of a Write that creates a file.
   - **PRs**: distinct `prUrl` values from `pr-link` records.
   - **Languages**: file extensions from Edit, Write and Read file paths, mapped to language names with a small table; unknown extensions are dropped.
   - **Projects**: the last path segment of each Session's `cwd`, ranked by Prompt count. Local Wrap only.
   - **Time**: all timestamps converted to the machine's local time zone. A Session's active time sums the gaps between its consecutive records, dropping any gap over 30 min; `activeHours` is the total over Sessions and `longestSession` is the Session with the most active time (dated by its first record). A streak counts consecutive local dates with at least one Prompt. The busiest day is the local date with the most Prompts.
   - **Words**: case-insensitive whole-word counts over Prompt text for `please`, `thanks`/`thank you`, `no`, `why`, and a swear list (fuck and variants, shit, wtf, damn, crap, bullshit, ffs), plus total swears per local weekday. Words are shown unmasked, per Parth's tone call.
   - **API-price equivalent**: a bundled price table per model family (input, output, 5-minute cache write, 1-hour cache write, cache read per MTok; `usage.cache_creation` splits writes into `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`, which are priced differently), filled from Anthropic's pricing page at build time ([to verify] values) and shown as "at API list prices as of <date>". Models missing from the table are left out of the total, and the Slide says how many.
3. **Snippet picker**: score each Prompt by swear hits, ALL-CAPS ratio, `!!!`, `???`, the words why, no, wtf, again, and short exasperated length. Take the top 20, each cut to 80 chars. Snippets never reach the Share Card or call 1.
4. **Roaster**: two sequential `claude -p` runs, each with `--safe-mode --output-format json --tools "" --no-session-persistence --model sonnet --system-prompt <roast-writer instructions>`, the stats (and for call 2 the Snippets) as JSON on stdin, a temp directory as cwd, and a 60 s timeout. Measured on Parth's machine on 3-Dec-2026 (Claude Code 2.1.334): about 3-5 s per call, `result` held clean JSON, and no new Transcript appeared. Without `--safe-mode` the call loaded the person's `~/.claude/CLAUDE.md` (checked); with it, CLAUDE.md, hooks, skills, plugins and MCP servers stay off and OAuth still works. That keeps the person's memory out of call 1. It does not keep the account email out: Claude Code still passes it, so call 1's output check also rejects the OS username, the home folder name, `@` and `₹€£¥` (see Call 1), and both system prompts say money is in US dollars, written with `$`. An older CLI that rejects `--safe-mode` exits non-zero, which falls back safely. `--system-prompt` makes the model a comedy writer instead of a coding agent, and `--model sonnet` gives every user the same voice. The parser still takes the text from the first `{` to the last `}` of `result`, in case a model wraps its JSON.
   - **Roast input** is built from named fields only (an allowlist, never "stats minus X"): numeric stats, tool names with every `MCP: <server>` replaced by `MCP`, model families (Opus, Sonnet, Haiku, Other; raw model ids can be proxy aliases), and the fixed word keys. No project name, `cwd`, raw model id or Prompt text.
   - **Call 1** gets the roast input and returns `{archetype, cardLine}`. Its output is also rejected (Fallback Archetype) when the Archetype or Card Line contains a project name, the OS username or the home folder name, an `@`, or any of `₹€£¥`. Names are one per Session (the last folder of the Session's first `cwd`, the rule the Projects stat uses) and match as whole words, case-insensitive; names under 3 chars are ignored, so a folder called `app` does not reject "happy".
   - **Call 2** gets the roast input plus the Snippets and returns `{roast}`. Only `roast` is taken from call 2's reply; any other field in it is ignored.
   - Model output crosses a trust boundary. Parse the JSON inside the CLI's `result`, check types and lengths (Archetype at most 40 chars, Card Line at most 90 chars, Roast at most 4 lines and 400 chars; the system prompt asks for tighter targets, 28 chars, 60 chars and 3 lines of 300 chars, because two real Card Lines measured 85 and 90 chars against the 90 cap; the Archetype is uppercased in code), and treat any failure as "no output". If call 1 fails, use the Fallback Archetype; if call 2 fails, the Archetype Slide shows no Roast. The two calls fail independently.
   - The terminal prints the notice in story 9 before call 1.
5. **Fallback Archetype rules**: about 8 Archetypes, each with a Card Line, picked by ordered thresholds. First match wins and the last rule always matches. Examples: peak hour 0-4 → THE 2AM REFACTORER; please per Prompt over 0.1 → THE DIPLOMAT; Interrupts per Session over 3 → THE BACKSEAT DRIVER; Bash share over 50% → THE SHELL GOBLIN. The implementer writes the full set in the spicy tone.
6. **Page builder**: substitute the stats JSON into the template as `<script type="application/json">`, with every `<` written as the JSON escape `\u003c` (backslash, u, 0, 0, 3, c), and write the single HTML file. No external requests at view time.

### Stats shape (the contract between node side, template and tests)

```ts
type Stats = {
  range: { first: string; last: string; daysKept: number }   // ISO dates, local
  sessions: number; prompts: number; slashCommands: number; promptsPerDay: number
  activeHours: number; peakHour: number; heatmap: number[][] // 7x24, Mon-first
  longestSession: { minutes: number; date: string }
  longestStreakDays: number; busiestDay: { date: string; prompts: number }
  tools: { name: string; share: number }[]                    // top 5
  lines: { added: number; removed: number }; prs: number
  languages: { name: string; share: number }[]                // top 5
  projects: { name: string; prompts: number }[]               // top 5, local only
  models: { name: string; share: number }[]   // families (Opus, Sonnet, Haiku, Other), merged from raw ids and sorted by share
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number; cacheHitRate: number }
  apiCost: { usd: number; asOf: string; unpricedModels: number }
  words: { please: number; thanks: number; no: number; why: number
           swears: Record<string, number>; swearsByWeekday: number[] } // 7, Mon-first
  interrupts: number; rejections: number; longestPromptChars: number
  archetype: { title: string; cardLine: string; source: 'claude' | 'fallback' }
  roast: string | null
  card: { year: number; archetype: string; cardLine: string; prompts: number
          activeHours: number; peakHour: number; topTool: string     // top built-in tool, or '-'
          topModel: 'Opus' | 'Sonnet' | 'Haiku' | 'Other'
          linesAdded: number; linesRemoved: number }           // the only input to the card renderer
  comeBackLater: boolean                                      // sessions < 3
  skipped: { lines: number; records: number }
}
```

### Browser side

- Slide player: one Slide visible at a time. Right-half tap, click, right arrow and space go forward; left-half tap and left arrow go back. A tap on an interactive element (a blurred project name, a Download button) acts on that element only and never navigates. No auto-advance. Opening the page with `#<n>` starts on Slide n, where n is the position among the Slides this Wrap shows (as on the progress bar), not the spec's Slide number (used for screenshots). The progress bar has one segment per Slide in this Wrap. Slides whose data is missing are left out: the Roast Slide body without a Roast, and the PR stat when the count is 0.
- Card renderer: draws the Share Card on a `<canvas>` at 1080x1920 and 1080x1080 from `stats.card` only. The node side builds `card` from listed fields: aggregate numbers, the top built-in tool name (MCP tools skipped, since a server name can be internal; '-' when the top 5 hold none), the top model's family, the Archetype and the Card Line. The renderer draws it and downloads it via `toBlob` and an `a[download]` link (`cc-unwrapped-9x16.png`, `cc-unwrapped-1x1.png`). System font stack only, so it works offline.
- Every transcript-derived or model-derived string (project names, Roast, longest-Prompt figure label) is set with `textContent`.

### Repo

- Windows support is [to verify]: the code uses `os.homedir()` and `path` throughout and `start` to open, but nobody has run it on Windows.
- New repo `~/Documents/repos/cc-unwrapped` on `feat/cc-unwrapped`. `main` has no commits yet; the first PR creates it (see Further Notes).

## UI

Approved canvas: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S (approved by Parth on 3-Dec-2026, 12 artboards). Build to it. The canvas has synthetic numbers; the Quips below are the templates.

**Pattern**: full-screen story player; the story is a 9:16 column centered on a dark, blurred backdrop on desktop, and fills the screen on mobile. "Wrapped pop" look: saturated clashing gradients that change per Slide, oversized heavy sans-serif numbers, abstract shapes behind the text. No Anthropic logo, Claude wordmark, Claude starburst or Spotify branding. This is a new product, so there is no existing pattern to depart from.

**Slides, in order** (example Quips; the implementer writes 2-3 variants per Slide, chosen by the stat's value, spicy and profane per Parth):

| # | Slide | Canvas artboard | Example Quip |
|---|---|---|---|
| 1 | Cover: "Claude Code, Unwrapped", date range, days kept, "not affiliated with Anthropic" | S1 | "50 days your machine bothered to remember." |
| 2 | Prompts, Sessions, per day | S2 (+ mobile) | "Claude has heard from you more than your mum has." |
| 3 | Active hours | none | "312 hours. That's not a hobby, that's a second job with no pay." |
| 4 | Peak hour + 7x24 heatmap | S4 | "Nothing good happens at 2am. Except, apparently, refactors." |
| 5 | Longest Session + longest streak | none | "9h 12m. That's not a session, that's a shift." |
| 6 | Busiest day | none | "4 Nov. Whatever broke that day, we hope it was worth it." |
| 7 | Top 5 tools | S7 | "Bash, 41%. You hired a very expensive terminal." |
| 8 | Lines +/- and PRs | none | "+48,210 / -31,004. Net positive. Barely." |
| 9 | Top languages; top projects blurred, tap to reveal | none | "Mostly TypeScript. We're sorry." |
| 10 | Model split | none | "84% Opus. Money is a social construct." |
| 11 | Tokens (cache-read hero, and a line under it: `<total> tokens in total · <pct>% from cache`, total = input + output + cache read + cache write), cache hit rate, API-price equivalent | S11 | "Claude has read your codebase more times than you have." |
| 12 | "please" vs the most-used swear (thanks as a small line beneath), with swears by weekday | S12 | "Polite on Monday, feral by Thursday." |
| 13 | Interrupts, Rejections, "no" and "why" counts, longest Prompt | none | "You interrupted Claude 140 times. Let the poor thing finish a sentence." |
| 14 | Archetype, Card Line, Roast | S14 | Model-written; with no Roast, the Archetype and Card Line alone |
| 15 | Share Card preview + "Download 9:16" / "Download 1:1", with "PNG saved on your machine. Nothing is uploaded." | S15 | none |

Slides with no artboard reuse the nearest layout:
- **S2 layout** (one hero number, label, Quip): 3, 6.
- **S12 layout** (side-by-side big counters): 5 (longest Session vs streak), 8 (added vs removed, PR count beneath), 13 (a 2x2 of Interrupts, Rejections, "no", "why", with the longest Prompt as one line beneath).
- **S7 layout** (ranked bars): 9 (languages as bars, top projects as a blurred list beneath), 10 (models).

**Share Card** (artboards Card916, Card11): drawn from `stats.card` only. "CLAUDE CODE UNWRAPPED <year>", the Archetype, then six stat rows (Prompts, hours with Claude, peak hour, top built-in tool, top model family, lines +/-), the Card Line, "npx cc-unwrapped", and "not affiliated with Anthropic". The 1:1 is the same content tightened.

**States**:

| State | Trigger | What shows |
|---|---|---|
| Parsing | always, in the terminal | `Parsing 1,557 files... 812/1557` progress line, then a done line with time and skipped count |
| No transcripts | projects directory missing or holding no `.jsonl` | Terminal: "No Claude Code transcripts found in <dir>. Use Claude Code for a bit, then come back." Exit 1, no HTML |
| Under 3 Sessions | `comeBackLater` | The EMPTY artboard Slide ("3 sessions? That's not a wrap, that's a napkin. Go build something and come back."), then the Share Card Slide; the progress bar shows 2 segments (departure: the artboard shows 1) |
| Roast off or failed | `--no-roast`, no `claude`, non-zero exit, timeout, invalid output | Terminal: one line naming the reason; the Wrap uses the Fallback Archetype; Slide 14 shows no Roast |
| Call 2 only failed | | The model-written Archetype and Card Line, with no Roast |
| Skipped data | malformed lines or drifted records (unknown types are ignored, not counted) | Terminal done line: "skipped N lines" |
| Long data | 40-char Archetype, 90-char Card Line, 6-digit counts, long project names | Text wraps inside the 9:16 column; project names are ellipsised at one line; numbers use thousands separators and compact units (48k, 41.7B) |

**Copy that's fixed**: buttons "Download 9:16" and "Download 1:1"; footer "not affiliated with Anthropic"; the roast notice "Roasting you with Claude (sends 20 short prompt snippets; --no-roast to skip)...".

## Testing Decisions

- A good test drives the CLI as a user would and asserts on what comes out: the HTML file, its embedded stats JSON, the exit code and the terminal text. It asserts nothing about internal function names, so the one file stays free to restructure.
- **One seam**: `node --test` spawns the CLI with `--dir <fixture> --out <tmp> --no-open`, `CC_UNWRAPPED_CLAUDE=<fake-claude>` and a fixed `TZ` (for example `Asia/Kolkata`), so peak hour, heatmap and streak don't depend on the host. The fake records each stdin it receives to a file and replies with canned JSON; an env switch makes it exit non-zero or print invalid JSON.
- **Fixtures**: hand-written synthetic projects directories, one per topic (core counts, time, work, models, words, roast, card), each passed alone with `--dir`, so a topic's hand-computed totals never shift when another topic's fixture grows. Together they cover a Session with Prompts, slash commands, task notifications, an Interrupt and a Rejection; split assistant records sharing one `message.id`; a compaction summary (`isCompactSummary`); a resumed Session file that repeats earlier records and a `message.id` from another file; a Subagent run; an Edit structuredPatch and a Write create; an MCP tool call; a `pr-link`; a malformed line and an unknown record type; prompts spanning two local dates and 2am. A second fixture has 2 Sessions, and an empty directory covers no transcripts.
- Tests, one per behaviour:
  1. Each stats field matches the hand-computed value for the fixture (Prompt filter, message.id de-duplication, Subagent counting rules, lines, PRs, peak hour, streak, words, skipped counts).
  2. Call 1's recorded stdin contains no Snippet text and no project name. This guards card safety.
  3. Call 2's recorded stdin contains the Snippets.
  4. `--no-roast` makes no fake call and gives `archetype.source: 'fallback'`.
  5. A failing fake (non-zero exit, invalid JSON, over-length Archetype) gives the Fallback Archetype and still exits 0 with a Wrap.
  6. A fixture project directory whose `cwd` ends in `</script><script>x`, and a fake Roast containing the same string, both round-trip intact in the parsed stats JSON, and the raw string never appears in the HTML.
  7. An empty directory exits 1 with the no-transcripts message and writes no file.
  8. Under 3 Sessions sets `comeBackLater: true`.
  9. A fake call-1 reply whose Card Line repeats a fixture project name gives the Fallback Archetype; a fake call-2 reply that also carries `archetype` and `cardLine` leaves call 1's values in place.
  10. `stats.card` holds no project name, Snippet or Roast text.
  11. Local only: the output has no `http://` or `https://` in any `src`, `href`, `url()` or `@import`; the node file imports only `node:` modules; `package.json` has no `dependencies`.
- The browser side (slide navigation, PNG download, layout) is checked by headless-Chrome screenshots (`google-chrome --headless=new --screenshot`, opening `file:///<abs path>#<n>`) of a synthetic sample render, and finally of Parth's real data with `--no-roast` and with the roast on. Output and screenshots from real data stay in the session scratchpad, never the repo. There is no automated browser test.
- Prior art: none (new repo).

## Out of Scope

- Hosted share links or any upload; the person posts the PNG themselves.
- Team leaderboards or comparisons between people.
- `stats-cache.json` and any data beyond the Transcripts on the device; date-filter flags.
- Auto-advancing Slides, music, video export.
- Other coding agents (Codex, OpenCode).
- A clean or SFW mode; the tone is spicy by Parth's call.
- Automated npm publishing or release CI. Parth publishes by hand after merge.

## Further Notes

- `main` is unborn and the repo's hook blocks commits on `main`. At PR time the first push needs a base: either Parth creates `main` on GitHub with the initial commit, or the first branch is pushed as `main` with his say-so. Decide at `gh-pr`.
- The transcript format is undocumented. This spec's parsing rules were checked against Claude Code 2.1.x transcripts on Parth's machine on 3-Dec-2026 (record types, the `message.id` split, the Interrupt and Rejection strings, `structuredPatch` hunk shape, `pr-link`). Friends on other versions may hit drift; the skip-and-count rule keeps the Wrap alive.
- `claude -p` flags `--output-format`, `--tools`, `--no-session-persistence` were confirmed in `claude --help` for 2.1.334.
- `CLAUDE.md` holds the invariants (local only, card safety, escaping, zero dependencies, synthetic data); this spec does not repeat them as rules for later work.
