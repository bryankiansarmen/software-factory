import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkPullRequest, closedTickets } from "../pr-check/check.mjs";

const template = readFileSync(
  new URL("../templates/base/.github/pull_request_template.md", import.meta.url),
  "utf8",
);

const good = template
  .replace("Closes #", "Closes #12")
  .replace("**Reviewed:**", "**Reviewed:** abc1234 against the spec")
  .replace("**Findings:**", "**Findings:** None")
  .replace("**Outcome:**", "**Outcome:** Nothing to fix")
  .replaceAll("- [ ]", "- [x]")
  .replace(/- \[x\] (AI behaviour.*)/, "- [ ] $1. N/A: no AI features");

const run = (change = {}) =>
  checkPullRequest({
    body: good,
    template,
    files: ["lib/a.ts"],
    openBlockers: {},
    ...change,
  });
const failsWith = (change, ...patterns) => {
  const problems = run(change);
  assert.equal(problems.length, patterns.length, problems.join("\n"));
  patterns.forEach((pattern, i) => assert.match(problems[i], pattern));
};

test("a complete description passes", () => {
  assert.deepEqual(run(), []);
  assert.deepEqual(run({ body: good.replaceAll("\n", "\r\n") }), []);
});

test("the untouched template and an empty description fail", () => {
  assert.equal(run({ body: template }).length, 9);
  assert.equal(run({ body: null }).length, 9);
});

test("a ticket or a reason for having none is required", () => {
  failsWith({ body: good.replace("Closes #12", "") }, /No ticket/);
  failsWith({ body: good.replace("Closes #12", "No ticket:") }, /No ticket/);
  assert.deepEqual(
    run({ body: good.replace("Closes #12", "No ticket: CI upkeep") }),
    [],
  );
});

test("finds the tickets a description closes", () => {
  assert.deepEqual(closedTickets("Closes #1, fixes #2\nResolved: #3 closes #1"), [1, 2, 3]);
  assert.deepEqual(closedTickets("See #1 <!-- closes #2 -->\n```\ncloses #3\n```"), []);
  assert.deepEqual(closedTickets(null), []);
});

test("an open blocker fails", () => {
  failsWith({ openBlockers: { 12: [11, 9] } }, /#12 is still blocked by #11, #9/);
  assert.deepEqual(run({ openBlockers: { 12: [] } }), []);
});

test("checklist items can't be left open or removed", () => {
  failsWith({ body: good.replace("- [x] Inputs", "- [ ] Inputs") }, /open: "Inputs/);
  failsWith({ body: good.replace(/- \[x\] Inputs.*\n/, "") }, /missing: "Inputs/);
  failsWith({ body: good.replace("N/A: no AI features", "N/A") }, /open: "AI/);
  assert.deepEqual(
    run({ body: good.replace("N/A: no AI features", "\n  N/A: no AI features") }),
    [],
  );
});

test("the review record is required", () => {
  failsWith({ body: good.replace("abc1234 against the spec", "N/A") }, /"Reviewed"/);
  failsWith({ body: good.replace("Findings:** None", "Findings:**") }, /"Findings"/);
  failsWith({ body: good.replace("Nothing to fix", "") }, /"Outcome"/);
});

test("findings can be a list with bold text", () => {
  const list = "Findings:**\n  - **Naming:** wrong term\n  - **Bug:** none";
  assert.deepEqual(run({ body: good.replace("Findings:** None", list) }), []);
});

test("a migration needs a second review", () => {
  const files = ["supabase/migrations/1_a.sql"];
  failsWith({ files }, /migration/);
  failsWith(
    { files, body: good.replace("**Second review:**", "**Second review:** Not needed") },
    /migration/,
  );
  assert.deepEqual(
    run({
      files,
      body: good.replace("**Second review:**", "**Second review:** abc1234, no findings"),
    }),
    [],
  );
});

test("a spec needs no review record, but mixed changes do", () => {
  assert.deepEqual(run({ body: "", files: ["docs/specs/a.md", "GLOSSARY.md"] }), []);
  assert.notDeepEqual(run({ body: "", files: ["docs/specs/a.md", "a.ts"] }), []);
});
