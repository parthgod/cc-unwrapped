# cc-unwrapped

A local, Wrapped-style recap of one person's Claude Code history, built from the transcripts on their machine and shared as images.

## Source data

**Transcript**:
One JSONL file Claude Code keeps for a **Session** (or for a **Subagent run**), deleted after the user's retention period.
_Avoid_: log, history file

**Session**:
One top-level Claude Code conversation, identified by its session id; a **Subagent run** is never a Session.
_Avoid_: conversation, chat, thread

**Subagent run**:
Work a **Session** delegated to a subagent, kept in its own **Transcript** beneath that Session.
_Avoid_: sidechain, child session

**Prompt**:
A message the person typed into a **Session**, as opposed to tool results, hook output, slash-command expansions and system notices.
_Avoid_: message, user turn, query

**Interrupt**:
The person stopping Claude mid-response.
_Avoid_: cancel, abort, Esc

**Rejection**:
The person declining a tool call Claude asked permission for.
_Avoid_: denial, refusal

## The recap

**Wrap**:
The generated page: a sequence of **Slides** ending on the **Share Card**.
_Avoid_: report, recap page, dashboard

**Slide**:
One full-screen beat of the **Wrap** presenting one stat with its **Quip**.
_Avoid_: page, screen, story

**Quip**:
A hand-written template line attached to a **Slide**, chosen by the stat's value.
_Avoid_: caption, joke, copy

**Share Card**:
The summary image (9:16 or 1:1) the person downloads and posts; it carries only the **Archetype**, the **Card Line**, aggregate numbers, a built-in tool name and a model family.
_Avoid_: summary card, poster, image

**Archetype**:
The persona title the **Wrap** assigns the person, such as THE 2AM REFACTORER.
_Avoid_: persona, badge, title

**Card Line**:
The one-sentence tagline under the **Archetype** on the **Share Card**.
_Avoid_: tagline, subtitle

**Roast**:
A few lines of model-written mockery shown on the Archetype **Slide** only, never on the **Share Card**.
_Avoid_: burn, summary

**Snippet**:
A short excerpt of one **Prompt** chosen as material for the **Roast**.
_Avoid_: quote, sample

**Fallback Archetype**:
An **Archetype** and **Card Line** chosen by fixed rules when no model wrote them.
_Avoid_: default archetype
