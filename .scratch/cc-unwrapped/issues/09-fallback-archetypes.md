# 09: Fallback Archetypes

**What to build:** Every Wrap has an Archetype and Card Line even with no model: about 8 spicy rule-based Archetypes picked by ordered thresholds over the stats.

**Blocked by:** 05, 06, 08 (the rules read peak hour, tool shares, please and Interrupt rates).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline stage 5; § Stats shape field `archetype`.

**Test seam:** the CLI process with `--no-roast`; assert on the embedded stats JSON.

- [ ] About 8 rules, each giving an Archetype (at most 40 chars, uppercase) and a Card Line (at most 90 chars) in the spicy, profane tone. Rules are ordered, first match wins, and the last always matches. They include the spec's examples: THE 2AM REFACTORER, THE DIPLOMAT, THE BACKSEAT DRIVER, THE SHELL GOBLIN.
- [ ] Card Lines are built from aggregate numbers only: no Prompt text, no project names.
- [ ] `--no-roast` sets `archetype` from these rules with `source: 'fallback'` and `roast: null`.
- [ ] Tests (one per behaviour): the fixture lands on its expected Archetype; a fixture variant with no rule-specific traits lands on the catch-all.

## Resolution

8 ordered fallback Archetype rules (`FALLBACK_RULES`, `fallbackArchetype`) set `archetype` (source fallback) and `roast: null` after aggregation; tests in `test/archetype.test.js`.
