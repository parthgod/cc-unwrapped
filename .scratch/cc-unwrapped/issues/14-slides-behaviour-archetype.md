# 14: Slides 12-14 and the come-back-later Slide

**What to build:** The Wrap's finale run: please and thanks vs swears (with swears by weekday), the backseat-driver stats, the Archetype with its Roast, and the come-back-later Slide for people with under 3 Sessions.

**Blocked by:** 04 (the player and its slots).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § UI table rows 12-14, the layout mapping, and "States" rows Under 3 Sessions, Roast off or failed, Long data; § Stats shape. Canvas artboards S12, S14, Empty: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. View the sample render from 02 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> file:///<abs path>#<n>`; `playwright-cli` is not installed on this machine), plus a sample with `comeBackLater: true` and one with `roast: null`.

- [ ] Slide 12 (S12: "please" vs the most-used swear, thanks as a small line beneath, swears-by-weekday bars), 13 (S12 layout: 2x2 of Interrupts, Rejections, "no", "why", with the longest Prompt as one line beneath), 14 (S14: Archetype, Card Line, Roast via `textContent`; with `roast: null`, Archetype and Card Line only).
- [ ] The come-back-later slot (04 decides when it shows) draws the Empty-artboard Slide: "3 sessions? That's not a wrap, that's a napkin. Go build something and come back." Its progress bar shows 2 segments (it plus the Share Card); list that as a departure from the artboard's 1.
- [ ] Long data: a 40-char Archetype and a 4-line, 400-char Roast fit the column.
- [ ] 2-3 Quip variants for slides 12 and 13, picked by value. Spicy and profane.
- [ ] Screenshots of slides 12, 14 and the come-back-later Slide match their artboards; departures are listed in the report.

## Resolution

Slides 12, 13, 14 and the come-back-later slot are built in bin/template.html (27ce83f); screenshots in the cache shots/14 directory.
