# 05: Time stats

**What to build:** The Wrap knows when the person works: active hours, longest Session, peak hour, the weekday-by-hour heatmap, longest daily streak and busiest day, all in the machine's local time zone.

**Blocked by:** 03 (classified records and the time stub).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullet "Time"; § Stats shape fields `activeHours`, `peakHour`, `heatmap`, `longestSession`, `longestStreakDays`, `busiestDay`.

**Test seam:** the CLI process with a fixed `TZ`; assert on the embedded stats JSON.

- [ ] A Session's active time sums gaps between its consecutive records, dropping gaps over 30 min. `activeHours` totals all Sessions. `longestSession` is the Session with the most active time, dated by its first record.
- [ ] `peakHour` and `heatmap` (7x24, Monday first) count Prompts by local weekday and hour.
- [ ] `longestStreakDays`: the longest run of consecutive local dates with at least one Prompt. `busiestDay`: the local date with the most Prompts.
- [ ] The `time` fixture (its own projects directory) gains Prompts at 2am local, Prompts spanning two consecutive local dates, and a 45-minute gap inside one Session.
- [ ] Tests (one per behaviour): active hours drop the long gap; peak hour and heatmap cell; streak and busiest day; a different `TZ` moves the peak hour (proves local time).

## Resolution

statTime fills activeHours, longestSession, peakHour, heatmap, longestStreakDays and busiestDay in local time; 4 tests in test/time.test.js.
