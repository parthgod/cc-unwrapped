# 01: Scaffold, CLI and page tracer

**What to build:** `cc-unwrapped --dir <fixture> --out <file> --no-open` writes a self-contained HTML **Wrap** whose embedded stats JSON carries the transcript date range, and whose only Slide is a bare cover. An empty or missing directory exits 1 with the no-transcripts message. This ticket lays the rails every other ticket rides: package, bin, flags, transcript discovery and streaming, page builder, test harness, gate.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Packaging, § Pipeline (stages 1 and 6), § Stats shape, § Testing Decisions; § UI "States" rows Parsing and No transcripts.

**Test seam:** the CLI process (spawned by `node --test`, with `--dir`, `--out`, `--no-open`, a fixed `TZ` and `CC_UNWRAPPED_CLAUDE`).

- [ ] `package.json`: name `cc-unwrapped`, MIT, `bin` → the one ESM node file, `engines.node >= 18`, zero dependencies, `files` lists only what ships. LICENSE (MIT, Parth Gandhi).
- [ ] Flags `--dir`, `--out` (default `./cc-unwrapped.html`), `--no-open`, `--no-roast` parsed with `node:util` `parseArgs`. Projects dir defaults to `$CLAUDE_CONFIG_DIR/projects`, else `~/.claude/projects`. The platform opener runs unless `--no-open`.
- [ ] Discovery: Session Transcripts (directly in a project folder) are told apart from Subagent runs (`<session>/subagents/`). Files are streamed line by line, with a terminal progress line. Malformed lines are counted in `skipped.lines`.
- [ ] The HTML template is a separate source file inlined into the output at generation time, so the output makes no network requests. Stats JSON goes into a `<script type="application/json">` with every `<` written as `<`. Every key of the spec's Stats shape is present with zero/empty defaults, so later tickets fill fields without changing the contract.
- [ ] A test-only helper renders the template from a hand-written synthetic full Stats sample (the canvas numbers), so browser tickets can view every Slide before the node-side tickets land.
- [ ] Test harness: a synthetic fixture projects dir (a start; later tickets extend it), an empty-dir case, and a fake `claude` that records each stdin to a file named by an env var and replies with canned JSON (env switch for non-zero exit or invalid JSON).
- [ ] Tests: the range in the embedded JSON matches the fixture; the empty dir exits 1 with "No Claude Code transcripts found in <dir>…" and writes no file.
- [ ] `.claude/hooks/gate.sh` runs `node --check` on the node file, then `node --test`, accepting `--all` and `--since <sha>` (both run everything; the suite is small). `.claude/review-profile.md`: `base: main`, plus review focus on the CLAUDE.md invariants (card safety, escaping, local only, zero dependencies).
