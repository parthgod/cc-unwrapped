# 01: Scaffold, CLI and page tracer

**What to build:** `cc-unwrapped --dir <fixture> --out <file> --no-open` writes a self-contained HTML **Wrap** whose embedded stats JSON carries the transcript date range, and whose only Slide is a bare cover. An empty or missing directory exits 1 with the no-transcripts message. This ticket lays the rails every other ticket rides: package, bin, flags, transcript discovery and streaming, page builder, test harness, gate.

**Blocked by:** None (can start immediately).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Packaging, § Pipeline (stages 1 and 6), § Stats shape, § Testing Decisions; § UI "States" rows Parsing and No transcripts.

**Test seam:** the CLI process (spawned by `node --test`, with `--dir`, `--out`, `--no-open` and a fixed `TZ`).

- [ ] `package.json`: name `cc-unwrapped`, MIT, `bin` → the one ESM node file, `engines.node >= 18.3` (`util.parseArgs`), zero dependencies, `files` lists only what ships. LICENSE (MIT, Parth Gandhi).
- [ ] Flags `--dir`, `--out` (default `./cc-unwrapped.html`), `--no-open`, `--no-roast` parsed with `node:util` `parseArgs`. Projects dir defaults to `$CLAUDE_CONFIG_DIR/projects`, else `~/.claude/projects`. The platform opener runs unless `--no-open`.
- [ ] Discovery: Session Transcripts (directly in a project folder) are told apart from Subagent runs (`<session>/subagents/`). Files are streamed line by line, with a terminal progress line counting files (`Parsing 1,557 files... 812/1557`) and a done line with the elapsed time and "skipped N lines". Malformed lines are counted in `skipped.lines`.
- [ ] The HTML template is a separate source file inlined into the output at generation time, so the output makes no network requests. Stats JSON goes into a `<script type="application/json">` with every `<` written as the JSON escape `\u003c`. Every key of the spec's Stats shape is present with zero/empty defaults, so later tickets fill fields without changing the contract.
- [ ] Test harness: synthetic fixtures as one projects directory per topic, each passed alone with `--dir` (this ticket adds `core`; later tickets add their own topic directories), and an empty-dir case. One test file per topic (core, time, work, models, words, roast, card, sample), so parallel tickets never edit the same test file; shared spawn and parse helpers live in one helper module this ticket writes.
- [ ] Tests (one per behaviour): the range in the embedded JSON matches the fixture; the done line reports skipped lines for a fixture with one malformed line; the empty dir exits 1 with "No Claude Code transcripts found in <dir>…" and writes no file; local only: the output has no `http://` or `https://` in any `src`, `href`, `url()` or `@import`, the node file imports only `node:` modules, and `package.json` has no `dependencies`.
- [ ] Timing: one run on Parth's real data (`--no-roast --no-open --out <session scratchpad>/real.html`) finishes in under 60 s; quote the done line. The output stays in the scratchpad.
- [ ] `.claude/hooks/gate.sh` runs `node --check` on the node file, then `node --test`, accepting `--all` and `--since <sha>` (both run everything; the suite is small). `.claude/review-profile.md`: `base: main`, plus review focus on the CLAUDE.md invariants (card safety, escaping, local only, zero dependencies).

## Resolution

Scaffolded package, bin, template, page builder, discovery and streaming reader, test harness and gate; the real-data run took 12.9s.
