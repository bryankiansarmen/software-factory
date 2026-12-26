# {Project name}

{One sentence: who it is for and what it does.}

## Commands

| Task | Command |
|---|---|
| Run locally | `npm run dev` |
| All checks before a PR | `npm run format:check && npm run lint && npm run typecheck && npm test && npm run build` |
| Browser tests | `npm run test:e2e` |

## Project rules

{Rules an agent would break without being told, each with its reason. Delete this section if there are none.}

## Building a ticket

- One ticket per session. The owner starts it with `/mattpocock-skills:implement #<ticket>`.
- Start only when every ticket that blocks it is closed.
- Get the change reviewed before opening the PR, by an agent that did not see the build. A migration also needs a second review, from a new session that the owner starts.
- Put a migration in its own PR. Give the owner a separate ticket for applying it, and set that ticket as a blocker of the app change that needs it.
- Write the PR description from `.github/pull_request_template.md`, even if a skill brings its own template. CI checks it, except for PRs that change only `docs/` and `GLOSSARY.md`, such as specs.
- After the PR, stop and give the owner the command for the next ticket. Don't start it in the same session, even if asked to proceed.

## Gates

The owner alone chooses ideas, approves specs, merges PRs and releases to production.
Agents also never spend money or touch production data. A hook blocks the common commands.
When one is blocked, stop and ask: don't look for another route.

## Agent skills

### Issue tracker

Tickets are GitHub Issues; specs are files in `docs/specs/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.
