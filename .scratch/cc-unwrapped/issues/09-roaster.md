# 09: Snippet picker and Roaster

**What to build:** By default the Wrap gets a model-written Archetype and Card Line (call 1, aggregates only) and a Roast that quotes the person's spiciest Prompts (call 2). The terminal announces it first. Any failure falls back without losing the Wrap.

**Blocked by:** 08 (failure path uses the Fallback Archetype), 07 (scoring shares the word lists).

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline stages 3 and 4; § UI "States" rows Roast off or failed, Call 2 only failed; § UI "Copy that's fixed" (the roast notice); § Testing Decisions tests 2-5.

**Test seam:** the CLI process with `CC_UNWRAPPED_CLAUDE` pointing at the fake `claude` from 01.

- [ ] Snippet picker: scores Prompts by swear hits, ALL-CAPS ratio, `!!!`, `???`, why, no, wtf, again, and short exasperated length; takes the top 20, each cut to 80 chars.
- [ ] Two sequential runs of the `claude` executable (or `CC_UNWRAPPED_CLAUDE`) with `-p --output-format json --tools "" --no-session-persistence --model sonnet --system-prompt <roast-writer instructions>`, JSON on stdin, a temp dir as cwd, and a 60 s timeout each. Call 1 stdin holds the aggregate stats with `projects` removed and no Snippets. Call 2 stdin holds the same aggregates plus the Snippets.
- [ ] Output validation: parse the CLI JSON, take `result` from its first `{` to its last `}`, parse that, and check types and lengths (Archetype at most 40 chars, Card Line at most 90 chars, Roast at most 4 lines and 400 chars). Any failure counts as no output. The calls fail independently: call 1 failing → Fallback Archetype; call 2 failing → `roast: null`.
- [ ] The terminal prints "Roasting you with Claude (sends 20 short prompt snippets; --no-roast to skip)..." before call 1, and one line naming the reason when a call fails (not installed, exit code, timeout, invalid output).
- [ ] The fake gains a canned Roast containing `</script><script>x`.
- [ ] Tests (one per behaviour): call 1 stdin contains no Snippet text and no project name; call 2 stdin contains the Snippets; a successful fake gives `source: 'claude'` and the Roast (the `</script>` string round-trips in the parsed JSON and never appears raw in the HTML); `--no-roast` makes no call; non-zero exit, invalid JSON and an over-length Archetype each give the fallback and exit 0 with a Wrap.
