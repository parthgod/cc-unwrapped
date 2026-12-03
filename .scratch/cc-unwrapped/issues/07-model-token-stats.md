# 07: Models, tokens and API-price equivalent

**What to build:** The Wrap shows the model split, total tokens, cache hit rate, and what the usage would have cost at API list prices.

**Blocked by:** 03 (the models stub).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullets "Tokens and models", "API-price equivalent"; § Stats shape fields `models`, `tokens`, `apiCost`.

**Test seam:** the CLI process; assert on the embedded stats JSON.

- [ ] Assistant records count once per `message.id` across all files; the first record seen supplies `usage`. Model `<synthetic>` is excluded. Subagent runs count.
- [ ] `models`: share of assistant messages per model. `tokens`: input, output, cache read, cache write, and `cacheHitRate` = cache read / (input + cache read + cache write).
- [ ] `apiCost`: a bundled price table per model family (input, output, 5-minute cache write, 1-hour cache write, cache read per MTok). Cache writes are priced per lifetime from `usage.cache_creation.ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`, falling back to `cache_creation_input_tokens` at the 5-minute rate when the split is absent. Take the values from Anthropic's pricing page today (load the `claude-api` skill for current models and prices, never from memory) and record its date in `asOf`. Models missing from the table are excluded from `usd` and counted in `unpricedModels`.
- [ ] The `models` fixture (its own projects directory) gains split assistant records sharing one `message.id`, a `message.id` repeated in another file, a `<synthetic>` message, and an unpriced model name.
- [ ] Tests (one per behaviour): token totals de-duplicate by `message.id` within and across files; model shares exclude `<synthetic>`; cache hit rate; `apiCost.usd` for the fixture with `unpricedModels: 1`.

## Resolution

statModels counts tokens and models once per message.id (synthetic excluded), derives cacheHitRate, and prices usage from a bundled per-family table (asOf 3-Nov-2026) with unpriced models counted.
