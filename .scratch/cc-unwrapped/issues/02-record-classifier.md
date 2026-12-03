# 02: Record classifier and core counts

**What to build:** The Wrap counts the person's real Prompts and Sessions: global de-duplication, the Prompt filter, slash commands, Interrupts, Rejections, unknown-record skipping and the come-back-later flag. Later stat tickets reuse this classification for every per-Prompt and per-Session figure.

**Blocked by:** 01.

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullets "De-duplication is global", "Session", "Prompt", "Interrupt", "Rejection"; § UI "States" row Under 3 Sessions.

**Test seam:** the CLI process; assert on the embedded stats JSON.

- [ ] Every record counts once by `uuid` across all files (first seen wins). The classifier exposes, to later stages, each non-duplicate record with its Session, whether it is a Prompt, and the Prompt text.
- [ ] Prompt = a `user` record on a Session, not `isMeta`, not `isCompactSummary`, whose text (string content or `text` blocks), with leading whitespace trimmed, starts with neither `<` nor `[`. `<command-name>` records count as `slashCommands`.
- [ ] `sessions` counts Session Transcripts holding at least one non-duplicate Prompt. `prompts` and `promptsPerDay` (over `range.daysKept`) are filled in.
- [ ] `interrupts` counts user texts starting `[Request interrupted by user`. `rejections` counts `tool_result` content starting `The user doesn't want to proceed with this tool use.`
- [ ] Unknown record types are counted in `skipped.records` and never throw. `comeBackLater` is true when `sessions < 3`.
- [ ] The fixture gains: task notifications, a slash command, an Interrupt, a Rejection, a compaction summary, an `isMeta` record, a Prompt with leading whitespace, a resumed Session file repeating earlier records, an unknown record type. A second fixture has 2 Sessions.
- [ ] Tests (one per behaviour): Prompt and Session counts match hand-computed values (compaction summary and duplicates excluded); slash commands, Interrupts and Rejections; skipped counts; the 2-Session fixture sets `comeBackLater`.
