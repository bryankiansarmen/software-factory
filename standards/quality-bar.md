# Quality bar

What must pass before the owner is asked to merge.

| Check | Applies to | Where it runs |
|---|---|---|
| Formatting, lint, types, tests, build | All projects | `node-ci.yml` |
| No high-severity advisories in production dependencies | All projects | `node-ci.yml` |
| No secrets in the git history | All projects | `secret-scan.yml` |
| End-to-end smoke test, including an accessibility scan | Web apps | `node-ci.yml` with `e2e: true` |
| Evals at or above the baseline | AI features | Project CI |
| Review against the spec and coding standards | All changes | `/implement`, before the PR |
| Ticket with no open blockers, checklist and review record | All PRs except specs | `pr-check`, called by `pr.yml` |

Shared CI for Python is added with the first Python project. Until then, a Python project runs the same kinds of checks in its own workflow.

## The PR check

`pr-check` reads the PR's description and fails if something is missing. It proves that a review was recorded, not that it was good. A migration also needs a second review, from a new session, that names a commit in the PR. If a rebase replaces that commit, the review has to be repeated.

Blockers count whether they are linked on GitHub or written under "Blocked by" in the ticket. Start that part with a "Blocked by" heading or a line that begins with those words. Write `none`, or issues as `#3, #4`, with a title after a dash if you like. An entry with a number the check can't read fails. The PR that first adds the template is checked against its own copy.

It runs again when the description is edited. After closing a blocker, re-run it by hand.

## Flaky tests

A test that passes only on a retry fails CI. Set `failOnFlakyTests: !!process.env.CI` in the Playwright config, and keep retries on so that a trace is recorded. Fix the cause, which may be a real bug. If it can't be fixed now, skip the test with a link to its ticket.

## Coverage

Core logic starts at 80%, set in the project's test configuration. There is no target for the whole repository, because that rewards testing trivial code.

## Evals

- Keep the cases and the baseline in the repository, and include known failures.
- Run them when a prompt, model, tool or retrieval step changes.
- Results vary between runs. Repeat enough times to tell a real drop from noise, and record how many.
- Raising the baseline is normal. Lowering it needs the owner's approval and a written reason.
