# 06: Work stats (tools, lines, PRs, languages, projects)

**What to build:** The Wrap shows what Claude did: top 5 tools by share, lines added and removed, PRs opened, top languages and top projects.

**Blocked by:** 03 (classified records and the work stub).

**Status:** done

**Spec:** `.scratch/cc-unwrapped/spec.md` § Pipeline, stage 2 bullets "Tools", "Lines added and removed", "PRs", "Languages", "Projects"; § Stats shape fields `tools`, `lines`, `prs`, `languages`, `projects`.

**Test seam:** the CLI process; assert on the embedded stats JSON.

- [ ] `tools`: top 5 `tool_use` names by share, from Sessions and Subagent runs. MCP tools are grouped as `MCP: <server>`.
- [ ] `lines`: `+` and `-` lines from `toolUseResult.structuredPatch` hunks, plus every line of a Write that creates a file.
- [ ] `prs`: distinct `prUrl` values from `pr-link` records.
- [ ] `languages`: top 5 by share, from Edit, Write and Read file-path extensions through a small extension table. Unknown extensions are dropped.
- [ ] `projects`: top 5 by Prompt count, named by the last path segment of the Session's `cwd`.
- [ ] The `work` fixture (its own projects directory) gains an Edit with a structuredPatch, a Write create, an MCP tool call, a Subagent run with tool calls, three `pr-link` records holding two distinct URLs, and a project whose `cwd` ends in `</script><script>x`.
- [ ] Tests (one per behaviour): tool shares including Subagent runs and MCP grouping; lines; PR de-duplication; languages; projects ranking. Plus the escaping test: the `</script><script>x` project name round-trips intact in the parsed stats JSON, and the raw string never appears in the HTML.

## Resolution

statWork fills tools, lines, prs, languages and projects; tests in test/work.test.js on the `work` fixture. A project is named by the last path segment of cwd, so the `</script><script>x` cwd gives `script><script>x`.
