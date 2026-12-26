# Gates

| Gate | Enforced by |
|---|---|
| Idea | Process only: nothing starts without the owner's choice |
| Spec | Spec PR, which only the owner merges |
| Merge | Protected `main`, required checks and the command hook |
| Release | Manual production release and the command hook |

## The command hook

`.claude/hooks/gates.mjs` runs before every shell command an agent makes. It blocks merging and approving PRs, pushing to `main`, force pushes, version tags, releases, production deployments, production variables and changes to hosted services and databases. The full list is in [the tests](../tests/gates.test.mjs).

It is a safeguard against mistakes, with known limits:

- It sees shell commands only, not connectors (MCP servers) or scripts that call an API themselves.
- It reads commands as written, so aliases, variables, heredocs and generated commands can hide one.
- It knows a script only by name: `npm run deploy` is blocked, but `npm run ship` is not.
- It needs Node.js to be installed.

So keep production credentials out of agent sessions, and use local or preview environments for development.

## Protecting `main`

Set this on GitHub once CI has run for the first time, under **Settings → Rules → Rulesets**:

- Apply it to the default branch.
- Require a pull request, with 0 approvals. You can't approve your own PR, and agents use your account.
- Require the CI checks to pass, including `record` from `pr.yml`.
- Block force pushes and deletions.

Because agents use your GitHub account, GitHub can't tell your merge from theirs. The hook makes that distinction, so merge from the GitHub website.

## Manual production releases

A host that deploys every push to `main` turns the merge gate into the release gate too. Turn off automatic promotion to production in the host's settings, and write the release steps in the project's README.
