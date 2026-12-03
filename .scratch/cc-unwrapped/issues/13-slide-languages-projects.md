# 13: Slide 9 (languages and tap-to-reveal projects)

**What to build:** Slide 9 shows the top languages as ranked bars and the top projects as a blurred list; tapping a name reveals it without advancing, so the person can screen-record the Wrap without leaking client names.

**Blocked by:** 04 (the player, its slot and its tap rule).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § UI table row 9 and the layout mapping (S7 layout); § Browser side (tap rule, `textContent`); § Stats shape fields `languages`, `projects`. Canvas artboard S7 for the bar layout: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. View the sample render from 02 (full and long-data variants) in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> file:///<abs path>#<n>`).

- [ ] Language bars in the S7 layout, then up to 5 project names, blurred, each marked tap-to-reveal per the 04 tap rule, ellipsised at one line, rendered through the shared `textContent` helper.
- [ ] 2-3 Quip variants picked by the top language. Spicy and profane.
- [ ] Screenshots: names blurred by default; the long-data variant ellipsises. The reveal-without-advance behaviour is left for Parth's review (no browser automation is installed); say so in the report.

## Resolution

Slide 9 renders language bars (S7 layout) plus up to 5 blurred, ellipsised, tap-to-reveal project rows with 3 top-language Quips; reveal-without-advance is unverified in a real browser.
