# 07: Word stats

**What to build:** The Wrap counts how the person talks to Claude: please, thanks, no, why, each swear, swears per weekday, and the longest Prompt.

**Blocked by:** 02.

**Status:** ready-for-agent

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullet "Words"; § Stats shape fields `words`, `longestPromptChars`.

**Test seam:** the CLI process with a fixed `TZ`; assert on the embedded stats JSON.

- [ ] Case-insensitive whole-word counts over Prompt text: `please`; `thanks` plus `thank you`; `no`; `why`; and each swear in the list (fuck and variants such as fucking and fucked, shit, wtf, damn, crap, bullshit, ffs) as its own key in `words.swears`.
- [ ] `words.swearsByWeekday`: total swears per local weekday, Monday first.
- [ ] `longestPromptChars`: the longest Prompt's length. Compaction summaries never count, since 02 excludes them.
- [ ] The fixture gains Prompts with mixed-case words, words inside other words ("nobody", "shitake") that must not count, and swears on two weekdays.
- [ ] Tests (one per behaviour): word counts respect whole-word matching; swear keys; per-weekday totals; longest Prompt.
