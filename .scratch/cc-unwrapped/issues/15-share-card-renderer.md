# 15: Share Card renderer and downloads

**What to build:** The last Slide previews the Share Card and offers "Download 9:16" and "Download 1:1", which save PNGs drawn on `<canvas>` from `stats.card` only. It draws the sample's `card` from 02; ticket 16 fills `card` from real stats.

**Blocked by:** 04 (the player and the Share Card slot).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Browser side (Card renderer bullet); § Stats shape field `card`; § UI table row 15, "Share Card" paragraph, "Copy that's fixed". Canvas artboards S15, Card916, Card11: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. Screenshot Slide 15 of the sample render from 02 with headless Chrome (`--screenshot`, `#15`), and render a test-only page that draws both cards through the same renderer and shows them as images, then screenshot it. Clicking the Download buttons is left for Parth's review (no browser automation is installed).

- [ ] The card renderer draws at 1080x1920 and 1080x1080 from `stats.card`: "CLAUDE CODE UNWRAPPED <year>", the Archetype, six stat rows (Prompts, hours with Claude, peak hour, top built-in tool, top model family, lines +/-), the Card Line, "npx cc-unwrapped", "not affiliated with Anthropic". System font stack only.
- [ ] The renderer receives `stats.card` alone; it has no access to `roast`, `projects` or any Prompt-derived field.
- [ ] Slide 15 shows the 9:16 card preview (the same canvas, scaled), the two buttons, and "PNG saved on your machine. Nothing is uploaded." Downloads use `toBlob` and an `a[download]` link named `cc-unwrapped-9x16.png` and `cc-unwrapped-1x1.png`. Button taps never navigate.
- [ ] Long data: a 40-char Archetype and a 90-char Card Line wrap inside the card.
- [ ] The rendered cards match the Card916 and Card11 artboards, with departures listed in the report.

## Resolution

Slide 15 previews the 9:16 Share Card and downloads both PNGs from a canvas renderer that reads `stats.card` alone; test/cards.js renders both cards for screenshots.
