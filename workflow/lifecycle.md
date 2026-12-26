# Lifecycle

From idea to released software. **Bold** steps are gates that only the owner passes.

| Step | Do this | Result |
|---|---|---|
| 1. Capture | Open an Idea issue in this repository | Scored idea |
| **2. Choose** | Compare scores, then pick one | Chosen idea |
| 3. Start | Follow [new-project.md](new-project.md) | Connected repository |
| 4. Plan | `/mattpocock-skills:grill-with-docs`, then `/mattpocock-skills:to-spec` | Spec PR |
| **5. Approve spec** | Read it, then merge the PR | Agreed spec |
| 6. Slice | `/mattpocock-skills:to-tickets` | Tickets with their order |
| 7. Build | New session on a new branch: `/mattpocock-skills:implement #12` | Reviewed commits |
| 8. Submit | Ask for a PR using the project's template | PR with evidence and a review record |
| **9. Merge** | Read the evidence and the diff, then merge | Updated `main` and preview |
| **10. Release** | Follow the project's release steps | Live version |
| 11. Learn | `/mattpocock-skills:retro` after each milestone | At most three improvements |

Small fixes start at step 7 with a ticket. They don't need a spec.

## Scoring ideas

Add the four scores in the form: value, skills, effort and cost. Each runs from 1 to 3, and higher is better. Use the total to start the comparison, not to make the decision. Reject an idea if you can't name who would use it.

## Working in short sessions

- One ticket per session. If it won't fit, split it.
- Work in progress is limited to one ticket per project.
- When stopping early, commit to the branch and comment on the ticket with what is done, what is next and what is failing.
- To resume, give a new session the ticket number.

## Roles

- **Planner:** steps 4 and 6.
- **Builder:** steps 7 and 8.
- **Reviewer:** the review that `/implement` runs at the end, using agents that did not see the build. For risky changes, such as payments, permissions or migrations, run `/mattpocock-skills:code-review main` again in a new session, and add the result to the PR under **Second review**. For migrations, CI requires it.

Don't use `/implement-spec` for now. It runs several builders at once, which decision record 0004 rules out.

## Learning

Track three numbers per project: tickets merged without major rework, bugs found after release, and days from chosen idea to live.

Code moves into a template or shared package only after two projects have needed it.
