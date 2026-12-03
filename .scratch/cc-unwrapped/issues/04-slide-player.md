# 04: Slide player and Wrapped pop shell

**What to build:** Opening a Wrap shows the cover as a full-screen story: a 9:16 column on a dark blurred backdrop (full screen on mobile) with a segmented progress bar. Right-half tap, click, right arrow and space go forward; left-half tap and left arrow go back. Slide tickets 11-15 plug their Slides into this player.

**Blocked by:** 02 (views its sample render).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Browser side (Slide player bullet, `textContent` bullet); § UI "Pattern", Slide 1 row. Canvas artboards S1, Mobile: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated (spec § Testing Decisions: the browser side is checked by loading the page). Verify with the sample render from 02 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> file:///<abs path>#<n>`; `playwright-cli` is not installed on this machine), at 1440x900 and 390x844.

- [ ] A Slide registry seeded with 15 named slots in the spec's order plus a come-back-later slot. Each slot holds a function from the stats to a DOM node, a predicate saying whether it shows, and a flag saying whether it shows when `comeBackLater` is true (only the come-back-later slot and the Share Card slot do). Each slot is its own top-level function with its own CSS block, separated from its neighbours by unchanged comment lines, and the registry already lists every slot name, so tickets 11-15 each fill only their own function and CSS block and their worktree merges never conflict. Empty slots are skipped. The progress bar has one segment per showing Slide.
- [ ] Navigation as above, plus: a tap on an interactive element (any button, or an element marked as tap-to-reveal) acts on that element and never navigates. No auto-advance. Opening the page with `#<n>` starts on Slide n, so each Slide can be screenshotted.
- [ ] Wrapped pop shell: per-Slide saturated gradient backgrounds, abstract shapes, heavy system sans-serif stack (offline), matching the S1 artboard's look. No Anthropic, Claude or Spotify marks.
- [ ] The cover Slide (S1): "Claude Code, Unwrapped", the date range, the days-kept Quip, and "not affiliated with Anthropic".
- [ ] Every transcript-derived or model-derived string reaches the DOM through `textContent` (a shared text helper the Slide tickets use).
- [ ] Shared layout builders for the three canvas layouts the Slide tickets reuse: S2 (hero number, label, Quip), S12 (side-by-side big counters) and S7 (ranked bars), so tickets 11-14 compose them instead of each writing its own.
- [ ] Shared number formatting: thousands separators and compact units (48k, 41.7B).
- [ ] Screenshots of S1 at desktop and mobile size match the artboards; departures are listed in the report.

## Resolution

Slide player, pop shell, cover Slide, 16-slot registry with per-slot function and CSS block, shared `el`/format helpers and S2/S12/S7 layout builders in `bin/template.html`.
