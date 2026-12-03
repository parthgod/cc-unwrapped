# 11: Slides 2-6 (volume and time)

**What to build:** The Wrap's opening run: Prompts and Sessions, active hours, peak hour with heatmap, longest Session vs streak, busiest day, each with spicy Quips chosen by the stat's value.

**Blocked by:** 04 (the player and its slots).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § UI table rows 2-6 and the layout mapping beneath it; § Stats shape. Canvas artboards S2, Mobile, S4: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. View the sample render from 02 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> file:///<abs path>#<n>`; `playwright-cli` is not installed on this machine).

- [ ] Slide 2 (S2 layout), 3 (S2 layout), 4 (S4: big peak hour plus a 7x24 heatmap), 5 (S12 layout: longest Session vs streak), 6 (S2 layout), each filling its own slot in the 04 player.
- [ ] 2-3 Quip variants per Slide, picked by the stat's value. Spicy and profane, specific to the number.
- [ ] Long data: 6-digit counts fit the 9:16 column with compact units.
- [ ] Screenshots of slides 2 and 4 match the S2 and S4 artboards; departures are listed in the report.

## Resolution

Slides 2-6 built in bin/template.html with value-picked Quips (commit 6c3b5fa); gate passed (24 tests, EXIT 0).
