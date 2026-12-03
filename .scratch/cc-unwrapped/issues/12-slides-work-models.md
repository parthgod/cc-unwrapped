# 12: Slides 7, 8, 10, 11 (tools, code, models, tokens)

**What to build:** The Wrap's middle run: top tools, lines and PRs, model split, tokens and API-price equivalent, each with spicy Quips. (Slide 9 is ticket 13.)

**Blocked by:** 04 (the player and its slots).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § UI table rows 7, 8, 10, 11 and the layout mapping; § Browser side (tap rule, `textContent`); § Stats shape. Canvas artboards S7, S11: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. View the sample render from 02 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> file:///<abs path>#<n>`; `playwright-cli` is not installed on this machine).

- [ ] Slide 7 (S7 ranked bars), 8 (S12 layout: added vs removed, PR count beneath, PR stat hidden when 0), 10 (S7 layout: models), 11 (S11: tokens, cache hit rate, API-price equivalent with "at API list prices as of <date>" and the unpriced-models note when non-zero).
- [ ] All transcript-derived strings (tool and model names) render through the shared `textContent` helper.
- [ ] 2-3 Quip variants per Slide, picked by the stat's value. Spicy and profane.
- [ ] Screenshots of slides 7 and 11 match the S7 and S11 artboards. Departures are listed in the report.

## Resolution

Slides 7, 8, 10, 11 built in bin/template.html (commit 8c4f99b); layoutCounters now colours the second counter via .alt so the VS divider no longer breaks it.
