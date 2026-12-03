# cc-unwrapped

A Spotify Wrapped-style recap of your Claude Code history. It reads the transcripts Claude Code keeps on your machine and writes one HTML page: 15 slides about how you use Claude Code, ending on a card you can download as a PNG and post.

Everything runs locally. Nothing is uploaded. The one exception is the optional roast, which goes through your own `claude` CLI (see [The roast](#the-roast)).

![A sample share card, made from synthetic data](docs/sample-card.png)

_The card above is made from synthetic test data._

## Run it

You need Node.js 18.11 or later. For the roast, you also need Claude Code installed and logged in.

```sh
npx github:parthgod/cc-unwrapped
```

It parses your transcripts, writes `cc-unwrapped.html` in the current folder and opens it in your browser. On about 1,500 transcripts (5 GB) it takes about 20 seconds, plus a few seconds for the roast.

Move through the slides with the arrow keys, Space, or a tap on the left or right half of the screen. The last slide has the download buttons for the card (9:16 or 1:1).

## Options

| Flag | What it does |
|---|---|
| `--no-roast` | Skips the roast. The archetype comes from fixed rules instead. |
| `--no-open` | Writes the page without opening it. |
| `--out <file>` | Writes the page somewhere else. The default is `./cc-unwrapped.html`. |
| `--dir <folder>` | Reads transcripts from another folder. The default is `~/.claude/projects`, or `$CLAUDE_CONFIG_DIR/projects` when that variable is set. |

## What's in it

1. Cover: the date range your transcripts cover
2. Prompts, sessions and prompts per day
3. Hours spent with Claude
4. Peak hour, with a weekday-by-hour heatmap
5. Longest session and longest streak
6. Busiest day
7. Top tools
8. Lines added and removed, and pull requests
9. Top languages, and your top projects blurred until you tap them
10. Model split (Opus, Sonnet, Haiku, Fable)
11. Tokens, cache hit rate, and what the usage would have cost at API prices
12. "please" against your most-used swear word, by weekday
13. Interrupts, rejected tool calls, and how often you typed "no" and "why"
14. Your archetype, a one-line tagline and the roast
15. The share card

Each slide has a one-line joke. The jokes swear.

With fewer than 3 sessions you get a short "come back later" slide instead, plus the card.

## The roast

Unless you pass `--no-roast`, cc-unwrapped makes two calls through your own `claude` CLI, on your account, using Sonnet:

1. **Archetype and tagline.** This call gets only aggregate numbers (counts, shares, hours, the top tools and model families). No prompt text and no project names.
2. **Roast.** This call gets the same numbers plus 20 short snippets from prompts you typed, each cut to 80 characters. They are picked for swearing, capital letters and runs of `!!!` or `???`.

Both calls run with `--safe-mode`, which keeps your `CLAUDE.md` files and memory out, with tools turned off, and without saving a session. Before the calls, the terminal prints a line saying what is sent.

The roast appears only on slide 14. It never goes on the card. The card holds only the archetype, the tagline, aggregate numbers, a tool name and a model family. If either call fails (no `claude`, logged out, or a reply that fails the checks), the archetype comes from fixed rules and the terminal says why.

## What it reads

It reads the `.jsonl` transcripts under the projects folder, including subagent runs. It counts only what is still on disk. Claude Code deletes transcripts older than its `cleanupPeriodDays` setting, so the recap may cover weeks rather than a year.

The page is a single file with its data inside. It loads nothing from the internet. Your project names are in that file, so check the page before you send the file itself to anyone. The PNG card is the part meant for sharing.

## Development

```sh
node --test          # 58 tests, run through the CLI on synthetic fixtures
node test/sample.js   # renders sample pages from synthetic data into a temp folder
```

No dependencies. The whole tool is `bin/cc-unwrapped.js` and `bin/template.html`.

Windows hasn't been tested. API prices are list prices as of 3-Nov-2026 and may be out of date.

Not affiliated with Anthropic. MIT licence.
