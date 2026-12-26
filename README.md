# Software Factory

A reusable way for one person, helped by AI agents, to turn ideas into released software. Agents plan, build and review. The owner decides.

```mermaid
flowchart LR
  I[Idea] --> G1{{Choose}} --> S[Spec] --> G2{{Approve}} --> T[Tickets]
  T --> B[Build and review] --> G3{{Merge}} --> P[Preview] --> G4{{Release}}
  G4 --> R[Retro] --> I
```

The four hexagons are gates that only the owner passes. Everything between them is work for agents.

## What's here

| Folder | Contents |
|---|---|
| [`workflow/`](workflow/lifecycle.md) | The steps from idea to release, the gates, and how to connect a project |
| [`standards/`](standards/quality-bar.md) | The quality bar and the default stack |
| [`templates/base/`](templates/base) | Files every project starts with, including the hook that blocks agents at the gates |
| [`.github/workflows/`](.github/workflows) | CI that projects call instead of copying |
| [`pr-check/`](pr-check) | The check that a PR has a ticket, checklist and review record |
| [`docs/adr/`](docs/adr) | Why the factory is designed this way |
| [`GLOSSARY.md`](GLOSSARY.md) | What the terms mean |

## Design principles

- **Extract, don't predict.** Code becomes shared after two projects have needed it.
- **Automated checks over written rules.** Instructions get forgotten; checks don't.
- **Small and resumable.** Each ticket fits in one session, so work survives long breaks.
- **Free by default.** Spending needs a decision.

## Roadmap

- [x] Foundation: workflow, standards, base template and shared CI
- [x] Proof: connect one existing project
- [x] Full run: take one feature from spec to retro
- [ ] Ideas: score candidates and choose the first new product
- [ ] First product: build it, extracting a Python AI template along the way
- [ ] Later: full-stack template and unattended work

## Credits

The workflow uses [Matt Pocock's skills](https://github.com/mattpocock/skills). The files in `templates/base/docs/agents/` are adapted from them under the MIT licence.
