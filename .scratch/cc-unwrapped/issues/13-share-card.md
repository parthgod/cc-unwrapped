# 13: Share Card and downloads

**What to build:** The last Slide previews the Share Card and offers "Download 9:16" and "Download 1:1", which save PNGs drawn on `<canvas>` from the Archetype, Card Line and aggregate numbers only.

**Blocked by:** 03.

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Browser side (Card renderer bullet); § UI table row 15, "Share Card" paragraph, "Copy that's fixed". Canvas artboards S15, Card916, Card11: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** none automated. Screenshot Slide 15 of the test-only sample render with headless Chrome (`--screenshot`, `#15`), and render a test-only page that draws both cards through the same renderer and shows them as images, then screenshot it. Clicking the Download buttons is left for Parth's review (no browser automation is installed).

- [ ] The card renderer draws at 1080x1920 and 1080x1080: "CLAUDE CODE UNWRAPPED <year of range end>", the Archetype, six stat rows (Prompts, hours with Claude, peak hour, top built-in tool with MCP tools skipped, top model, lines +/-), the Card Line, "npx cc-unwrapped", "not affiliated with Anthropic". System font stack only.
- [ ] The renderer receives a card object built from those fields alone; it has no access to `roast`, `projects` or any Prompt-derived field.
- [ ] Slide 15 shows the 9:16 card preview (the same canvas, scaled), the two buttons, and "PNG saved on your machine. Nothing is uploaded." Downloads use `toBlob` and an `a[download]` link named `cc-unwrapped-9x16.png` and `cc-unwrapped-1x1.png`. Button taps never navigate.
- [ ] Long data: a 40-char Archetype and a 90-char Card Line wrap inside the card.
- [ ] The rendered cards match the Card916 and Card11 artboards, with departures listed in the report.
