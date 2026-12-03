# Review: `feat/cc-unwrapped` into `main`
_3-Dec-2026 · base: empty tree (`main` has no commits) · 69 files, +3,072/-0 · 41 commits · spec: `.scratch/cc-unwrapped/spec.md`_

## Verdict: Merge with fixes

No finding breaks a safety rule in `CLAUDE.md`. Eight Important findings need fixing first. On real data, Slide 10 shows raw model ids. The Share Card headline is hidden behind a shape. The account email reaches call 1, so an employer name could land on a card people post.

## Checks (evidence-backed)

| Check | Result | Evidence |
|---|---|---|
| Gate, `bash .claude/hooks/gate.sh --all` at `3db9e2c` | pass (from caller) | `tests 49, pass 49, fail 0`, EXIT 0, log `gate-phase4.log`. Lanes A, B and C reran `node --test` with the same result. |
| Working tree untouched by reviewers | pass | `git status --short` printed nothing after all lanes. |
| Real-data parse time | 54.1 s warm, 62.3 s cold | Lane A: `Done: 1,581 files in 54.1s`, peak RSS 367 MB. Ticket 17 recorded 62.3 s on the first run. The spec limit is 60 s. |
| Model pricing on real data | all ids priced | `unpricedModels: 0`. All 7 ids are in `PRICES`. |
| Call-1 request capture (lane B, local listener) | email present; no CLAUDE.md, memory or currency text | See the Important finding on the account email. |
| Sink grep in `template.html` | pass | `innerHTML`, `insertAdjacentHTML`, `outerHTML`, `document.write` and `eval` matched only a comment at line 212. |
| Network use | pass | No `fetch`, `XMLHttpRequest`, `WebSocket`, `<img>` or remote URL in the template. Node spawns only `claude` and the platform opener. |
| Dependencies | pass | `package.json` has none. Only `node:` imports. |
| UI against canvas | 12/12 artboards compared | 5 artboards depart. See the UI findings. |
| Over-engineering tally | 13 findings | `net: -35 lines (-0 deps) possible.` |

Lane D (Verify) was skipped because the caller's gate ran at the same HEAD. Lane F (Impact) was folded into lane A, since a new repo has no outside callers.

## Findings

### Blockers (Critical)

None.

### Major (Important)

1. `bin/template.html:459-473`, data from `bin/cc-unwrapped.js:347`. Slide 10 shows raw model ids, not families. On real data the hero reads "claude-opus-5-5 84%" over three lines, with 7 bars. The `top.name === 'Haiku'` Quip can never fire. Someone split across two Opus versions gets the "No model above 45%" Quip while 85% Opus. `card.topModel` (`:585`) has the same fault: it takes the family of the top id, not the top family. The sample hid this because `test/sample.js:39` uses family names. Fix: merge with `mergeShares(s.models, modelFamily)` for the Slide and the card, and give the sample real-shaped ids. (Lanes A, C.)
2. `bin/cc-unwrapped.js:548`. The account email reaches call 1 even with `--safe-mode`. Claude Code adds a built-in reminder holding the email. The only guard is the prompt line "never use real names", so the model could put the employer's name into the Archetype or Card Line. The rupee amount seen in one real Archetype most likely came from the model guessing a locale from that email (an inference; no currency or locale text was in the request). `spec.md:91` claims `--safe-mode` keeps org names out, which is false for the email domain. Fix: add `os.userInfo().username`, the home folder name and `@` to the reject list, reject `[₹€£¥]`, say "money is in US dollars, written with $" in the system prompt, and correct the spec line. (Lanes B, C.)
3. `bin/cc-unwrapped.js:456-461`, checked at `:548`. The project-name reject list has 314 names on real data, against 41 per-Session names. It takes the last folder of every record's `cwd`. With substring matching, 56 of those names sit inside ordinary English words, so a short folder name like "app" rejects "happy". Call 1 never sees project names, so the broad list adds false fallbacks and no protection. Fix: one name per Session, the rule `statWork` uses at `:293`, and match whole words. (Lanes A, C; lane B agrees it is a quality issue, not a leak.)
4. `bin/template.html`, `drawCard`. On the 9:16 Share Card the lime blob sits behind the lime Archetype, so the last letters of "REFACTORER" vanish (`review-h/cards/cards-full.png`). In the long variant a white Archetype sits half over it (`cards-long.png`). This is the image people post. The approved Card916 artboard has the same geometry. Fix: move the blob above the title, or draw it first and give the Archetype a dark backing. (Lane H.)
5. `bin/template.html:190-191` and the Slide 4, 9 and 11 shape rules. White text sits on pale decorative shapes on four Slides:
   - Slide 15: the yellow square tints the 55% see-through Download 1:1 button and makes the note "Nothing is uploaded." unreadable; the lime circle sits under "THAT'S" (`review-h/full-15.png`).
   - Slide 9: the cyan circle covers the "46%" and "24%" labels and the bar ends (`full-9.png`, also the real `shots/17/roast-9.png`).
   - Slide 4: the cyan blob sits under the start of the Quip, about 1.4:1 contrast (`full-4.png`).
   - Slide 11: the cyan blob sits under "cache-read tokens" and the Quip (`full-11.png`).

   The canvas has the same geometry for Slide 15, so approval did not catch it. Fix: move or shrink each shape clear of text and buttons, and make the button fill opaque. (Lanes H, C.)
6. `bin/cc-unwrapped.js:38-52`. Parse time misses the 60 s limit on a cold run (62.3 s, ticket 17) and sits at 52-54 s warm. Every line goes through `JSON.parse` before the type filter. Fix: skip lines that contain none of `"user"`, `"assistant"` or `"pr-link"` before parsing, then remeasure. (Lanes A, C.)
7. `bin/cc-unwrapped.js:534`. Unreachable guard: `out === null || typeof out !== 'object'`. `out` is `JSON.parse` of text that starts with `{`, which gives an object or throws, and the throw is caught just above. Fix: delete the line. (Lane G.)
8. `bin/cc-unwrapped.js:390-391`. Unreachable guard: `Number.isNaN(t)` in `statWords`. A bad timestamp already throws in `rangeTracker.add` (`:93`, called at `:649`), so the reader counts the record as skipped before `agg.add` runs. Fix: delete the guard. Keep the one at `:199`, since `pr-link` records without a timestamp do reach `statTime`. (Lane G.)

### Minor

Correctness and terminal output:
- `bin/cc-unwrapped.js:656`. With a TTY and `--no-roast`, the notice lands on the end of the progress line (`5/5Roast off ...`). Fix: write the newline before either branch. (Lanes A, C.)
- `bin/cc-unwrapped.js:666`. The done line prints only malformed lines; drifted records are left out. The `core` fixture shows "skipped 1 lines" with one more drifted record. Fix: print lines plus records. (Lane C.)
- `bin/cc-unwrapped.js:528, 564-567`. With no `claude`, the terminal prints two reason lines, and every non-zero exit blames an old Claude Code, which misnames the logged-out and usage-limit cases. Fix: skip call 2 after ENOENT and print the CLI's stderr tail. (Lane C.)
- `bin/template.html:325`. `fmtCompact(stats.promptsPerDay)` rounds 1.7 to "2 a day" and anything under 0.5 to "0 a day". Fix: one decimal under 10. (Lane A.)
- `bin/cc-unwrapped.js:16-31`. De-duplication keeps the first copy in file-name order, not time order. On real data: 556 vs 557 Sessions, $5,776.48 vs $5,777.12. Fix: sort files by `mtimeMs`. (Lane A.)
- `bin/cc-unwrapped.js:41-42`. One unreadable or vanished file rejects `main` and kills the Wrap. Needs confirmation that Claude Code's transcript cleanup can run during a parse. Fix: count the file as skipped on a stream error. (Lane A.)
- `bin/cc-unwrapped.js:584, 486`. `topTool` is "the first tool that isn't MCP", not a built-in tool as the spec and glossary say. A fixture with an invented tool name put that name on the card and into call 1. Fix: allowlist built-in tool names, map the rest to `Other`. (Lane B.)
- `bin/cc-unwrapped.js:522-524`. Run inside a Claude Code session, the child inherits `CLAUDECODE` and `CLAUDE_CODE_*`, which adds a session-naming request carrying call 2's stdin (the Snippets). Same endpoint, so no new destination. Fix: strip those variables from the child's env. (Lane B.)
- `PRICES` has no rows for older ids such as `claude-opus-4-5`, `claude-sonnet-4-5` or `claude-3-x`, and `unpricedModels` counts ids, not usage, so "1 model not priced" can hide most of the spend. Parth's data is fully priced; friends' data may not be. Fix: add rows marked [to verify], or report the unpriced share of messages. (Lane A.)
- `bin/cc-unwrapped.js:522`. Needs confirmation on Windows: `spawnSync('claude')` without a shell cannot run an npm `claude.cmd` shim, so the Roast would always fall back. (Lanes A, C.)
- `package.json:9`, `CLAUDE.md:13`. Needs confirmation: `parseArgs` option `default` arrived in Node 18.11, so `engines >=18.3` is too low. Only Node 22 and 24 are installed here. (Lane B.)

Spec fidelity:
- `bin/template.html:493`. Story 23 asks for total tokens; no total appears. The S11 artboard shows only cache-read tokens too, so either add a line or record the departure. (Lane C.)
- `bin/template.html:779-782`. `#n` means the nth showing Slide, not spec Slide n, once an empty Slide drops out. Confirm the intended meaning. (Lane C.)

Tests and code size:
- `test/fixtures/core/-home-synth-app/sess-1/subagents/agent-a.jsonl:1`. The Subagent-run record also has `isSidechain: true`, so no test fails if the `c.session !== null` check at `:152` goes. Fix: drop the flag from that record. (Lane A.)
- `test/sample.js:12-18`. A copy of `buildPage`. Its comment says the sample test checks escaping; it does not. Fix: export `buildPage` behind a main-module check and import it. (Lane G.)
- `test/sample.test.js:24-41`. The "variants differ" test only checks constants `sample.js` wrote. Fix: delete it. (Lane G.)
- `bin/cc-unwrapped.js:456-466`. The mid-pass Snippet prune is a speculative optimisation; Snippets are capped at 80 characters. Fix: push all, sort at the end. (Lane G.)
- `bin/cc-unwrapped.js:293, 459`. The `cwd` last-folder expression appears twice. Fix: one `projectName(cwd)` helper, which finding 3 needs anyway. (Lane G.)
- `bin/cc-unwrapped.js:196, 211, 261, 287, 328, 343`. Lazy `??= new Map()` and `if (!st.x) return` lines. Fix: create the Maps in `makeAggregator`. (Lane G.)
- `bin/template.html:475, 487`. `fmtAsOf` converts an ISO date only the sample sends; the CLI sends `3-Nov-2026`. Fix: delete it and change the sample. (Lane G.)

UI:
- `review-h/full-7.png`. The purple ring runs through the "TOP TOOLS" label. Same as the canvas. (Lane H.)
- `review-h/full-12.png`. Weekday labels are about 9 px against 11 px on the canvas. (Lane H.)
- `review-h/full-6.png`. White Quip on the orange end of the gradient, about 2.8:1. (Lane H.)
- `review-h/cbl-1.png`. The thin rule across the napkin card on the Empty artboard is missing. (Lane H.)
- `bin/template.html:6, 591`. The canvas uses Archivo Black; the page uses a system Arial Black stack to stay offline. Confirm it looks acceptable on macOS and Windows. (Lane H.)
- The long variant does not stress Slides 12 and 13 with 6-digit counts. (Lane H.)

### Nits

- `bin/cc-unwrapped.js:527`. A buffer overflow reads as "claude failed to start (ENOBUFS)". It still falls back.
- `bin/cc-unwrapped.js:280`. Creating an empty file counts as 1 added line.
- `bin/cc-unwrapped.js:378`. `\bno\b` also counts "no-op".
- `node --test` runs the four helper files as no-op tests, so the gate's 49 is 45 real tests. `helpers.run` leaves its temp folders behind.
- `.claude/review-profile.md:6`, `bin/cc-unwrapped.js:595`. The escape text reads "`<` becomes `<`"; it should say `\u003c`.
- `bin/cc-unwrapped.js:2-3, 184-185, 432`. Stale comments about later tickets.
- `bin/cc-unwrapped.js:644`. The progress line prints `1,557`; the spec shows `1557`.
- Call 1 still offers the `advisor` tool despite `--tools ''`. No flag removes it.
- `test/card.test.js:36`. A second `deepEqual` repeats the first test.
- `bin/cc-unwrapped.js:253, 344, 474` and `205, 391`. Repeated rounding and Monday-first weekday maths could be two named helpers. `bin/template.html:407, 453, 470` builds the percent label three times.
- `review-h/full-10.png`, `full-8.png`. Tight line height under "Opus" and "84%"; a hyphen instead of a minus in "-3.1M".

## Changed files

- Node CLI: `bin/cc-unwrapped.js`.
- Browser: `bin/template.html`.
- Tests: 9 `test/*.test.js` files, `test/helpers.js`, `test/fake-claude.js`, `test/sample.js`, `test/cards.js`, 27 fixture files under `test/fixtures/`.
- Config and docs: `package.json`, `LICENSE`, `.gitignore`, `.claude/hooks/gate.sh`, `.claude/review-profile.md`, `CLAUDE.md`, `GLOSSARY.md`, `docs/agents/*`, the spec and 17 tickets.
- Migrations: none.

## Strengths

- Every transcript or model string reaches the page through `textContent`, and `buildPage` writes each `<` as `\u003c`. The Share Card reads only the 10 fields of `stats.card`, built from a named allowlist, as is call 1's input.
- The roaster falls back on every failure path traced: missing binary, timeout, oversized output, non-zero exit, and bad or missing JSON. It spawns with an argument array and no shell, and removes its temp folder.
- Streaks and day counts use UTC midnights of local dates, so they hold across daylight-saving changes. The terminal copy and the claude flag set match the spec exactly, with tests asserting both.

## Round 1 delta

Fix commit `81af8f9` (`fix: review round 1`), re-reviewed with `git diff 3b64983..81af8f9`. Gate at `81af8f9`: `tests 55, pass 55, fail 0`, EXIT 0 (log `gate-round1.log`). Real-data run: `Done: 1,582 files in 18.3s` without the Roast and 25.3 s with it; `stats.models` holds families and the card holds exactly its 10 fields.

All 8 Important findings are fixed. The re-reviewer mutated a scratch copy for each new test and every one failed when its behaviour was removed (`pass 54, fail 1`). Finding 6 was resolved by measurement: readline takes 16.0 s of 18.6 s and `JSON.parse` under 1 s, so the earlier 54 s and 62.3 s came from machine load and a cold disk cache, and a parse filter would not help.

New findings in the fix diff:
- [Minor] `bin/cc-unwrapped.js:474`. `modelFamily` mapped the real `claude-fable-*` and `claude-mythos-*` ids to "Other". Fixed in the follow-up commit, with a test.
- [Minor] `bin/cc-unwrapped.js:529`. The env strip also removed `CLAUDE_CODE_OAUTH_TOKEN` and the Bedrock, Vertex and Foundry switches, so env-authenticated users would always fall back. Fixed in the follow-up commit with a keep-list, with a test.
- [Minor] A username or home folder name that is a common word (for example `admin`) rejects any Card Line containing it. The cost is a false fallback only. Left as is.
- [Nit] The stderr tail keeps ANSI codes. It is the CLI's own stderr and never echoes stdin.
- [Nit] `test/core.test.js:94` leaves temp folders behind. No test covers the one-name-per-Session rule or `fmtPerDay`.

Verdict after round 1: no Critical or Important findings remain. The fix loop stops here.

## Phase 6 round

Parth decided four open points on 3-Dec-2026: add a total-tokens line to Slide 11, keep `#n` as the position among showing Slides, add price rows for the 4.x ids, and apply the clean-up cuts and Nits. Commits `27ff313`, `d7fe62a` and `5050870` carry them. Slide 11 shows the total only, without the cache share he approved, because the ring and the bill already show it.

A delta re-review of `git diff 81af8f9..HEAD` found no regression:
- Stats from the old and new aggregator are identical on every fixture except the intended changes. The one side effect is that `apiCost.asOf` is now filled when no record is read.
- Snippet order is byte-identical on the `roast` fixture and on a 700-Prompt synthetic folder.
- The entry check runs through `node`, a symlink and `npx .`, and importing the file has no side effects. Importing without a script path threw; `5050870` fixes it.
- `os.userInfo()` runs only inside the roast's try/catch, so a `--no-roast` run never reaches it.
- Each new test failed when its behaviour was removed (10 of 10 mutations).

A headless Chrome run of the full sample confirmed the behaviour no earlier check exercised: arrow keys, Space, taps on each half of the Slide, the Slide 9 tap-to-reveal (it reveals and does not navigate), and both downloads (`cc-unwrapped-9x16.png` 1080x1920, `cc-unwrapped-1x1.png` 1080x1080), with no page errors.

Left as reported:
- The yellow square on the 9:16 card sits partly under the "lines" tile. The tile is 88% opaque, so its text stays legible.
- `PRICE_ASOF` still reads 3-Nov-2026, while the 4.x rows were taken on 3-Dec-2026. The whole table is [to verify] before release.
- The env keep-list names (`CLAUDE_CODE_OAUTH_TOKEN` and the Bedrock, Vertex and Foundry switches) are [to verify], as is which variable triggers the session-naming request. `CLAUDE_CODE_SKIP_*_AUTH` may also need keeping.
- The cold-cache parse time (62.3 s once, against the 60 s spec line) was not re-measured. Warm runs at HEAD take 18-20 s.
