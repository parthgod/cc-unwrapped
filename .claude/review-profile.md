base: main

Review focus: the invariants in CLAUDE.md.

- Card safety: the Share Card is drawn only from `stats.card`; no project name, Snippet or Roast text reaches it or call 1.
- Escaping: transcript and model strings render through text nodes, never `innerHTML`; the embedded JSON writes every `<` as `\u003c`.
- Local only: no network except the user's own `claude -p`; no external URL in the output.
- Zero dependencies: `package.json` has no `dependencies`; the node file imports only `node:` modules.
- Synthetic data only in tests, fixtures and docs.
