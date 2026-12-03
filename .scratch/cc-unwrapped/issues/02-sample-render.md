# 02: Synthetic sample render

**What to build:** A test-only command renders the Wrap template from a hand-written synthetic Stats sample holding every field (the canvas numbers), so the browser tickets can view and screenshot every Slide before the node-side stats land. Variants: the full sample, one with `comeBackLater: true`, one with `roast: null`, and one with long data (40-char Archetype, 90-char Card Line, 4-line 400-char Roast, 6-digit counts, long project names).

**Blocked by:** 01 (uses its page builder).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Stats shape; § Testing Decisions (browser check bullet); § UI "States" row Long data.

**Test seam:** the sample command itself; a `node --test` case asserts each variant renders a file whose embedded stats parse and match the sample.

- [ ] The sample lives under the test directory and follows the spec's Stats shape exactly, `card` included. It is synthetic, with no real transcript data.
- [ ] One command writes all four variants to a directory given on the command line (the session scratchpad when used by the browser tickets), never into the repo.
- [ ] The test above passes.

## Resolution

Added test/sample.js (four synthetic Stats variants, `node test/sample.js <out-dir>`) and test/sample.test.js; gate passed (9 tests).
