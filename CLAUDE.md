# cc-unwrapped

`npx cc-unwrapped` reads the Claude Code transcripts on the user's machine and writes a self-contained HTML **Wrap** of story **Slides** ending on a downloadable **Share Card**. Vocabulary: `GLOSSARY.md`.

## Invariants

These hold in every change; a test guards each one that a test can reach.

- **Local only.** The CLI uploads nothing. The single network path is the user's own `claude -p`, used for the **Roast**.
- **Card safety.** The **Share Card** is drawn only from the `card` object: aggregate numbers, a built-in tool name, a model family, the **Archetype** and the **Card Line**. The Archetype and Card Line come from the model call that never sees **Snippets** or project names (run with `--safe-mode`, so the person's CLAUDE.md and memory stay out too), or from the **Fallback Archetype** rules.
- **Escape everything from a transcript or a model.** Prompt text, Snippets, project names and model output render through text nodes (never `innerHTML`), and the embedded data JSON writes every `<` as `\u003c`.
- **Zero runtime dependencies**, Node >= 18.11. The browser side is inline vanilla JS and CSS in the page; the cards are drawn on `<canvas>`, with system fonts so the page works offline.
- **Synthetic data only** in tests, fixtures and docs. A real transcript never enters the repo.

## Commands

- Test: `node --test`
- Run on your own data: `node bin/cc-unwrapped.js` (add `--no-roast --no-open` for a quick loop)

## Transcript gotchas

- Claude Code writes one assistant message as several records, one per content block, each repeating `usage`. Count tokens and model use once per `message.id`.
- The transcript format is undocumented and drifts between Claude Code versions. Read only `user`, `assistant` and `pr-link` records and ignore other types; skip and count malformed lines and drifted records; never throw on them.

## Agent skills

### Issue tracker

Hybrid: findings and wayfinder maps are GitHub issues on `parthgod/cc-unwrapped`; specs in `docs/specs/`, spec tickets in `docs/tickets/` only while their branch lives. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.
