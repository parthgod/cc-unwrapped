# 12: Slides 12-14 and the come-back-later Slide

**What to build:** The Wrap's finale run: please and thanks vs swears (with swears by weekday), the backseat-driver stats, the Archetype with its Roast, and the come-back-later Slide for people with under 3 Sessions.

**Blocked by:** 03.

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § UI table rows 12-14, the layout mapping, and "States" rows Under 3 Sessions, Roast off or failed, Long data; § Stats shape. Canvas artboards S12, S14, Empty: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. View the test-only sample render from 01 in headless Chrome (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> <file>#<n>`; `playwright-cli` is not installed on this machine), plus a sample with `comeBackLater: true` and one with `roast: null`.

- [ ] Slide 12 (S12: please plus thanks vs swears, swears-by-weekday bars), 13 (S12 layout: 2x2 of Interrupts, Rejections, "no", "why", with the longest Prompt as one line beneath), 14 (S14: Archetype, Card Line, Roast via `textContent`; with `roast: null`, Archetype and Card Line only).
- [ ] When `comeBackLater` is true, the Wrap shows only the Empty-artboard Slide ("3 sessions? That's not a wrap, that's a napkin. Go build something and come back.") followed by the Share Card Slide.
- [ ] Long data: a 40-char Archetype and a 4-line, 400-char Roast fit the column.
- [ ] 2-3 Quip variants for slides 12 and 13, picked by value. Spicy and profane.
- [ ] Screenshots of slides 12, 14 and the come-back-later Slide match their artboards; departures are listed in the report.
