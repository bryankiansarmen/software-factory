# Software factory

Shared workflow, standards, templates and CI for the owner's projects. No product code lives here.

- Terms: `GLOSSARY.md`. Use them exactly.
- Reasons behind the design: `docs/adr/`. Read these before proposing a structural change.
- Process: `workflow/lifecycle.md`.
- Tests: `node --test tests/*.test.mjs`

## Rules

- This repository is public. Keep out client names, private ideas, personal details and secrets.
- `templates/base/` is copied into projects, so write its files for a project, not for the factory.
- Projects call the workflows by tag. A change that could break a caller needs a new major tag.
- Add a template or shared package only after two projects have needed it.
- The gates in `workflow/gates.md` apply here too: the owner merges, tags and publishes.

## Agent skills

Issues are GitHub Issues in this repository. Domain docs are single-context: `GLOSSARY.md` and `docs/adr/`.
