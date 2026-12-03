# 03: Record classifier and core counts

**What to build:** The Wrap counts the person's real Prompts and Sessions: global de-duplication, the Prompt filter, slash commands, Interrupts, Rejections, unknown-record skipping and the come-back-later flag. Later stat tickets reuse this classification for every per-Prompt and per-Session figure, and each fills its own stub.

**Blocked by:** 01.

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullets "De-duplication is global", "Session", "Prompt", "Interrupt", "Rejection"; § UI "States" row Under 3 Sessions.

**Test seam:** the CLI process; assert on the embedded stats JSON.

- [ ] Only `user`, `assistant` and `pr-link` records are read; other types are ignored. Each read record is handled inside its own try/catch, and a record whose shape fails is counted in `skipped.records`.
- [ ] Every record with a `uuid` counts once by it across all files (first seen wins); records without one are never de-duplicated by uuid. The classifier exposes, to later stages, each non-duplicate record with its Session, whether it is a Prompt, and the Prompt text.
- [ ] Prompt = a `user` record on a Session, not `isMeta`, not `isSidechain`, not `isCompactSummary`, whose text (string content or `text` blocks), with leading whitespace trimmed, is non-empty and starts with neither `<` nor `[`. User records whose text contains `<command-name>` count as `slashCommands`.
- [ ] `sessions` counts Session Transcripts holding at least one non-duplicate Prompt. `prompts` and `promptsPerDay` (over `range.daysKept`) are filled in.
- [ ] `interrupts` counts user texts starting `[Request interrupted by user`. `rejections` counts `tool_result` content starting `The user doesn't want to proceed with this tool use.`
- [ ] `comeBackLater` is true when `sessions < 3`.
- [ ] The aggregator gets one stub per stat group (time, work, models, words), each its own top-level function separated from its neighbours by unchanged comment lines, already called from the aggregation pass, so tickets 05-08 each fill only their own function body and their worktree merges never conflict.
- [ ] The `core` fixture (its own projects directory) gains: task notifications, a slash command starting `<command-name>` and one starting `<command-message>`, an Interrupt, a Rejection, a compaction summary, an `isMeta` record, a tool-result-only user record, an image-only user record, a Prompt with leading whitespace, a resumed Session file repeating earlier records, an unknown record type, and a `user` record with a drifted shape (for example a non-string where a string is expected). A second fixture has 2 Sessions.
- [ ] Tests (one per behaviour): Prompt and Session counts match hand-computed values (compaction summary, tool-result-only, image-only and duplicates excluded); both slash-command forms; Interrupts and Rejections; the drifted record is skipped and counted while the unknown type is ignored; the 2-Session fixture sets `comeBackLater`.

## Resolution

Classifier, global de-duplication, Prompt/Session/slash/Interrupt/Rejection counts and four wired stat-group stubs (statTime, statWork, statModels, statWords) added in 0aabe48.
