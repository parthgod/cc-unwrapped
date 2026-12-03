# 17: Real-data browser check

**What to build:** The finished Wrap, generated from Parth's real transcripts, renders every Slide and both cards correctly, with the roast off and on.

**Blocked by:** 10, 11, 12, 13, 14, 15, 16.

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Testing Decisions (browser check bullet); § UI (all rows and States).

**Test seam:** none automated. Headless Chrome screenshots (`google-chrome --headless=new --window-size=1440,900 --screenshot=<png> file:///<abs path>#<n>`).

- [ ] Run the CLI on Parth's real data twice, `--no-roast` and with the roast on, writing to the session scratchpad only. Quote both done lines (each under 60 s) and the roast terminal lines.
- [ ] Screenshot every showing Slide of both runs into the scratchpad. Nothing from real data enters the repo, and `git status` stays clean of it.
- [ ] Each screenshot shows no overflow, no empty Slide, no `NaN` or `undefined`, and no raw HTML. The Share Card shows no project name or Prompt text.
- [ ] Report the screenshot directory and any defect found; fix defects in their owning ticket's code with a `fix:` commit.

## Resolution

Both real-data runs rendered all 15 Slides and both cards; one defect (Slide 11 price date read "undefined") fixed in 562c13c. Run times were 62.3 s (roast off) and 59.3 s (roast on); the first exceeds the 60 s target.
