# 16: Node-side `card` object

**What to build:** The Wrap embeds `stats.card`, the only input to the Share Card, built on the node side from listed fields, so the card can never show a project name, Prompt text or Roast.

**Blocked by:** 07 (top model), 10 (Archetype and Card Line; covers 05, 06 and 08 through it).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Stats shape field `card`; § Browser side (Card renderer bullet); § Testing Decisions test 10.

**Test seam:** the CLI process; assert on the embedded stats JSON.

- [ ] `stats.card` is built from listed fields only: year of the range end, Archetype, Card Line, Prompts, active hours, peak hour, top built-in tool (MCP tools skipped; '-' when the top 5 hold none), top model mapped to its family (Opus, Sonnet, Haiku, Other), lines added and removed.
- [ ] A `card` fixture (its own projects directory) with tools (one MCP-only variant for the '-' case), models, lines and two projects.
- [ ] Tests (one per behaviour): `card` values for the `card` fixture, including the family mapping; the '-' case; `card` holds no project name, Snippet or Roast text (run with the fake `claude` from 10).

## Resolution

`stats.card` is built by `buildCard` after the Roaster from listed fields only, reusing the Roaster's `modelFamily`; tests in `test/card.test.js` on fixtures `card` and `card-mcp`.
