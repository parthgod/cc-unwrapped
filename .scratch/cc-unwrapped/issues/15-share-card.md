# 15: Share Card and downloads

**What to build:** The last Slide previews the Share Card and offers "Download 9:16" and "Download 1:1", which save PNGs drawn on `<canvas>` from `stats.card` only. This ticket also builds `card` on the node side.

**Blocked by:** 04 (the player and the Share Card slot), 07 (top model), 10 (Archetype and the post-aggregation step; covers 05, 06, 08 through it).

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Browser side (Card renderer bullet); § Stats shape field `card`; § UI table row 15, "Share Card" paragraph, "Copy that's fixed". Canvas artboards S15, Card916, Card11: https://claude.ai/artifact/RcqUJhho2nmv862s5tYH4S

**Test seam:** the CLI process for the node-side `card` (assert on the embedded stats JSON); none automated for drawing. Screenshot Slide 15 of the sample render from 02 with headless Chrome (`--screenshot`, `#15`), and render a test-only page that draws both cards through the same renderer and shows them as images, then screenshot it. Clicking the Download buttons is left for Parth's review (no browser automation is installed).

- [ ] The node side builds `stats.card` from listed fields only: year of the range end, Archetype, Card Line, Prompts, active hours, peak hour, top built-in tool (MCP tools skipped; '-' when the top 5 hold none), top model mapped to its family (Opus, Sonnet, Haiku, Other), lines added and removed.
- [ ] A `card` fixture (its own projects directory) with tools, models, lines and two projects.
- [ ] Tests (one per behaviour): `card` values for the `card` fixture, including the family mapping and the '-' case; `card` holds no project name, Snippet or Roast text.
- [ ] The card renderer draws at 1080x1920 and 1080x1080 from `stats.card`: "CLAUDE CODE UNWRAPPED <year>", the Archetype, six stat rows (Prompts, hours with Claude, peak hour, top built-in tool, top model family, lines +/-), the Card Line, "npx cc-unwrapped", "not affiliated with Anthropic". System font stack only.
- [ ] The renderer receives `stats.card` alone; it has no access to `roast`, `projects` or any Prompt-derived field.
- [ ] Slide 15 shows the 9:16 card preview (the same canvas, scaled), the two buttons, and "PNG saved on your machine. Nothing is uploaded." Downloads use `toBlob` and an `a[download]` link named `cc-unwrapped-9x16.png` and `cc-unwrapped-1x1.png`. Button taps never navigate.
- [ ] Long data: a 40-char Archetype and a 90-char Card Line wrap inside the card.
- [ ] The rendered cards match the Card916 and Card11 artboards, with departures listed in the report.
