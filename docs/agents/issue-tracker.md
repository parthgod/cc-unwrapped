# Issue tracker: hybrid (GitHub issues for findings, files for branch tickets)

Two kinds of work item live in two places. **Findings** and **wayfinder maps** are GitHub issues. **Specs** and **spec tickets** are markdown files committed with the work, and spec tickets leave the repo when their branch reaches its PR.

Use the `gh` CLI for issues. `gh` infers the repo from `git remote -v`. Before the first `gh issue create` of a session, check `gh repo view --json nameWithOwner` names this repo.

## Findings: GitHub issues

A **finding** is anything noticed outside the current task (a bug, smell, gap or follow-up), and any spec ticket still open when its branch reaches the PR.

- **Search first**: `gh issue list --state open --search "<key words>"`. On a match, add what you found with `gh issue comment <n> --body-file <file>` instead of filing a new one.
- **File**: `gh issue create --label needs-triage --title "<what is wrong, where>" --body-file <file>`. The body gives what is wrong, `file:line`, why it matters, and a suggested fix. It carries no secrets and no customer, policyholder or personal data: name the variable or the record type instead.
- **Read**: `gh issue view <n> --json number,title,body,labels,comments`.
- **List**: `gh issue list --state open --label <label> --json number,title,labels`.
- **Fixed by a branch**: put `Fixes #<n>` in the commit message that fixes it. gh-pr lists it in the PR, and closes it after the merge when the PR base is not the GitHub default branch (closing keywords act only on the default branch).
- **Close without a fix**: `gh issue comment <n> --body "<why>"`, then `gh issue close <n>` (add `--reason "not planned"` for wontfix).

Labels: `needs-triage` (filed by an agent), `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, and the wayfinder labels below. Only issues carry labels; spec and ticket files never do.

## Specs and spec tickets: files

- **Spec**: `docs/specs/YYYY-MM-DD-<feature-slug>-design.md`. Specs stay after the merge as the design record.
- **Spec tickets**: one file per ticket at `docs/tickets/<feature-slug>/NN-<slug>.md`, numbered from `01`; never one combined tickets file. The first line under the title is `Spec: docs/specs/<spec file>`.
- **Status**: a `Status:` line near the top: `open`, `claimed`, `blocked` or `done`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is ready when every ticket it lists is `done`.
- **Findings it fixes**: a `Fixes: #<n>, #<n>` line near the top when the spec folds in finding issues. The commit that completes the ticket says `Fixes #<n>` for each.
- **Comments / history**: append under a `## Comments` heading at the bottom.
- **Closing**: work closes through commits, never through PRs. Set `Status: done` and append a `## Resolution` with the commit SHA(s), in the same commit as the work.
- **Lifetime**: spec tickets and the branch's review report (`docs/reviews/<branch>__<date>.md`) exist only while the branch does. gh-pr removes them in one commit, `docs: drop branch tickets and review report`, before the PR opens. A ticket still open then becomes a finding issue first. The review report becomes a PR comment.

## When a skill says "publish to the issue tracker"

- A spec (`to-spec`): write the spec file. No triage label.
- Spec tickets (`to-tickets`, `ship-spec`): write the ticket files, creating the folder if needed.
- A finding: file a GitHub issue as above.

## When a skill says "fetch the relevant ticket"

- `#<n>`: `gh issue view <n>`.
- A path that exists: read the file.
- A `docs/tickets/` or `docs/reviews/` path that no longer exists: try `git show <archive sha>:<path>` when § Archive names a commit. If the path is not there, `sha=$(git log --all --full-history --format=%h -1 -- <path>)` finds the commit that removed it; read `git show $sha^:<path>`. The PR's Links section also holds `blob/<sha>/<path>` links to it.

## Archive

None. Specs and tickets under `.scratch/` from before 15-Dec-2026 stay there; read them in place.

## Review reports (for retro and correct)

Past branch reviews come from three places. Read all three and dedupe by each report's **key**: its `# Review:` line plus the next non-blank line (the date line), since one branch can have several reports with the same header.
1. `# Review: ` comments on merged PRs: `gh pr list --state merged --limit 200 --json number --jq '.[].number'`, then for each `gh pr view <n> --json comments --jq '.comments[].body | select(startswith("# Review: "))'`. A split report's parts all open with its key, then `Part <i> of <n>`; join them in order.
2. The archive commit in § Archive, when it names one: `git ls-tree -r --name-only <sha> docs/reviews`, read with `git show <sha>:<path>`.
3. Any `docs/reviews/*.md` still in the tree.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets. Local `gh` may predate 2.94, so the `gh api` forms below are the ones that always work.

- **Map**: one issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body: `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue labelled `wayfinder:<type>` (`research` / `prototype` / `grilling` / `task`), linked as a sub-issue of the map: `gh api --method POST repos/<owner>/<repo>/issues/<map>/sub_issues -F sub_issue_id=<child-db-id>`, where `<child-db-id>` is `gh api repos/<owner>/<repo>/issues/<n> --jq .id` (the database id, not the `#number`). Where sub-issues are unavailable, put `Part of #<map>` at the top of the child body and add the child to a task list in the map body.
- **Blocking**: `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`. Fallback: a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Count open blockers**: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by` (0 means startable).
- **Frontier**: the map's open sub-issues with no open blocker and no assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a pointer (gist + link) to the map's Decisions so far with `gh issue edit <map> --body-file <file>`.
