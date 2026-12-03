# 11: Slides 7-11 (tools, code, languages, models, tokens)

**What to build:** The Wrap's middle run: top tools, lines and PRs, languages with tap-to-reveal projects, model split, tokens and API-price equivalent, each with spicy Quips.

**Blocked by:** 03.

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § UI table rows 7-11 and the layout mapping; § Browser side (tap rule, `textContent`); § Stats shape. Canvas artboards S7, S11: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. View the test-only sample render from 01 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> <file>#<n>`; `playwright-cli` is not installed on this machine).

- [ ] Slide 7 (S7 ranked bars), 8 (S12 layout: added vs removed, PR count beneath, PR stat hidden when 0), 9 (S7 layout: language bars; top projects as a blurred list, each name revealed on tap without navigating, ellipsised at one line), 10 (S7 layout: models), 11 (S11: tokens, cache hit rate, API-price equivalent with "at API list prices as of <date>" and the unpriced-models note when non-zero).
- [ ] Project names render through the shared `textContent` helper.
- [ ] 2-3 Quip variants per Slide, picked by the stat's value. Spicy and profane.
- [ ] Screenshots of slides 7 and 11 match the S7 and S11 artboards; slide 9 shows blurred names, and a tap reveals one without advancing. Departures are listed in the report.
