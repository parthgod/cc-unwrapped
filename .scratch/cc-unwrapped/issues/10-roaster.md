# 10: Snippet picker and Roaster

**What to build:** By default the Wrap gets a model-written Archetype and Card Line (call 1, aggregates only) and a Roast that quotes the person's spiciest Prompts (call 2). The terminal announces it first. Any failure falls back without losing the Wrap.

**Blocked by:** 09 (failure path uses the Fallback Archetype), 08 (scoring shares the word lists).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline stages 3 and 4; § UI "States" rows Roast off or failed, Call 2 only failed; § UI "Copy that's fixed" (the roast notice); § Testing Decisions tests 2-5.

**Test seam:** the CLI process with `CC_UNWRAPPED_CLAUDE` pointing at a fake `claude` this ticket adds: it records each stdin to a file named by an env var and replies with canned JSON per call, with env switches for non-zero exit, invalid JSON, an over-length Archetype, a Card Line repeating a fixture project name, and a call-2 reply that also carries `archetype` and `cardLine`.

- [x] Snippet picker: scores Prompts by swear hits, ALL-CAPS ratio, `!!!`, `???`, why, no, wtf, again, and short exasperated length; takes the top 20, each cut to 80 chars.
- [x] Two sequential runs of the `claude` executable (or `CC_UNWRAPPED_CLAUDE`) with `-p --safe-mode --output-format json --tools "" --no-session-persistence --model sonnet --system-prompt <roast-writer instructions>`, JSON on stdin, a temp dir as cwd, and a 60 s timeout each. Both calls take a roast input built from named fields only (an allowlist): numeric stats, tool names with `MCP: <server>` replaced by `MCP`, model families (Opus, Sonnet, Haiku, Other), fixed word keys. Call 1 stdin is the roast input; call 2 stdin is the roast input plus the Snippets.
- [x] Output validation: parse the CLI JSON, take `result` from its first `{` to its last `}`, parse that, and check types and lengths (Archetype at most 40 chars, Card Line at most 90 chars, Roast at most 4 lines and 400 chars). Any failure counts as no output. The system prompt asks for tighter targets than the validator (Archetype 28 chars, Card Line 60 chars, Roast 3 lines of 300 chars), and code uppercases the Archetype. Call 1 output is also rejected when its Archetype or Card Line contains any project name (case-insensitive, names of 3+ chars). Only `roast` is taken from call 2's reply. The calls fail independently: call 1 failing → Fallback Archetype; call 2 failing → `roast: null`.
- [x] The terminal prints "Roasting you with Claude (sends 20 short prompt snippets; --no-roast to skip)..." before call 1, and one line naming the reason when a call fails (not installed, exit code, timeout, invalid output). A non-zero exit suggests updating Claude Code, since a CLI older than `--safe-mode` rejects the flag.
- [x] The fake's canned Roast contains `</script><script>x`.
- [x] A `roast` fixture (its own projects directory) with swear-heavy and calm Prompts across two projects and one assistant message from an odd model id (for example `acme-proxy-gpt`), so Snippet ranking, the project-name checks and the model-family allowlist have material.
- [x] Real-call check: run the real `claude` five times against Parth's data (roast on, output to the session scratchpad) and report how many replies passed validation; adjust the prompt until at least 4 of 5 pass.
- [x] Tests (one per behaviour): call 1 stdin contains no Snippet text and no project name; call 2 stdin contains the Snippets; a successful fake gives `source: 'claude'` and the Roast (the `</script>` string round-trips in the parsed JSON and never appears raw in the HTML); `--no-roast` makes no call; non-zero exit, invalid JSON and an over-length Archetype each give the fallback and exit 0 with a Wrap; a Card Line repeating a project name gives the fallback; a call-2 reply carrying `archetype` and `cardLine` leaves call 1's values in place; call 1 stdin holds no `MCP: <server>` name and no raw model id (the odd model id appears only as `Other`).

## Resolution

Snippet picker and two-call `claude -p` Roaster with independent fallbacks landed in 5981202; real-call check passed 5 of 5 after the prompt was told to send one JSON object only.
