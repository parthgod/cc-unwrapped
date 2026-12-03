# 08: Word stats

**What to build:** The Wrap counts how the person talks to Claude: please, thanks, no, why, each swear, swears per weekday, and the longest Prompt.

**Blocked by:** 03 (Prompt text and the words stub).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullet "Words"; § Stats shape fields `words`, `longestPromptChars`.

**Test seam:** the CLI process with a fixed `TZ`; assert on the embedded stats JSON.

- [ ] Case-insensitive whole-word counts over Prompt text: `please`; `thanks` plus `thank you`; `no`; `why`; and each swear in the list (fuck and variants such as fucking and fucked, shit, wtf, damn, crap, bullshit, ffs) as its own key in `words.swears`. Keys come only from the fixed list (a variant counts under its base word), so no Prompt text can become a key.
- [ ] `words.swearsByWeekday`: total swears per local weekday, Monday first.
- [ ] `longestPromptChars`: the longest Prompt's length. Compaction summaries never count, since 03 excludes them.
- [ ] The `words` fixture (its own projects directory) gains Prompts with mixed-case words, words inside other words ("nobody", "shitake") that must not count, and swears on two weekdays.
- [ ] Tests (one per behaviour): word counts respect whole-word matching; swear keys, with "fuckwit" counting under `fuck` and no new key; per-weekday totals; longest Prompt.

## Resolution

`statWords` counts please, thanks, no, why, per-base-word swears, swears per weekday and longest Prompt; `SWEARS` and `WORDS` sit beside it for ticket 10.
