# Connect a project

## New project

1. Create an empty repository beside this one, then copy in everything from `templates/base/`, including the hidden files.
2. Add the application code with the stack's own generator.
3. Continue with "Finish the setup" below.

## Existing project

1. Work on a new branch.
2. Copy files from `templates/base/` that the project doesn't have. Merge the ones it does, and never overwrite its README or agent instructions.
3. Continue below.

## Finish the setup

1. Fill in the `{placeholders}` in `AGENTS.md` and `README.md`.
2. Define the npm scripts CI needs: `format:check`, `lint`, `typecheck`, `test`, `build` and, for web apps, `test:e2e`. A missing script fails CI on purpose.
3. In `.github/workflows/ci.yml`, set `e2e` and add any non-secret build variables through `env`.
4. Create the labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix`.
5. Open a PR and get CI green.
6. Protect `main` and make production releases manual, as described in [gates.md](gates.md).
7. Start Claude Code in the project folder and accept the trust prompt. Then ask it to run `gh pr merge 0`. It should be blocked.

CI refers to this repository's `v1` tag, so the factory must be published and tagged first.
