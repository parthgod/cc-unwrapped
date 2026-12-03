# 03: Slide player and Wrapped pop shell

**What to build:** Opening a Wrap shows the cover as a full-screen story: a 9:16 column on a dark blurred backdrop (full screen on mobile) with a segmented progress bar. Right-half tap, click, right arrow and space go forward; left-half tap and left arrow go back. Slide tickets 10-13 plug their Slides into this player.

**Blocked by:** 01.

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Browser side (Slide player bullet, `textContent` bullet); § UI "Pattern", Slide 1 row. Canvas artboards S1, Mobile: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated (spec § Testing Decisions: the browser side is checked by loading the page). Verify with the test-only sample render from 01 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> <file>#<n>`; `playwright-cli` is not installed on this machine), at 1440x900 and 390x844.

- [ ] A Slide registry: each Slide is a function from the stats to a DOM node, plus a predicate saying whether it shows for these stats. The progress bar has one segment per showing Slide.
- [ ] Navigation as above, plus: a tap on an interactive element (any button, or an element marked as tap-to-reveal) acts on that element and never navigates. No auto-advance. Opening the page with `#<n>` starts on Slide n, so each Slide can be screenshotted.
- [ ] Wrapped pop shell: per-Slide saturated gradient backgrounds, abstract shapes, heavy system sans-serif stack (offline), matching the S1 artboard's look. No Anthropic, Claude or Spotify marks.
- [ ] The cover Slide (S1): "Claude Code, Unwrapped", the date range, the days-kept Quip, and "not affiliated with Anthropic".
- [ ] Every transcript-derived or model-derived string reaches the DOM through `textContent` (a shared text helper the Slide tickets use).
- [ ] Shared number formatting: thousands separators and compact units (48k, 41.7B).
- [ ] Screenshots of S1 at desktop and mobile size match the artboards; departures are listed in the report.
