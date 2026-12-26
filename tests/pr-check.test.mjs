import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkPullRequest, closedTickets, writtenBlockers } from "../pr-check/check.mjs";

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

const run = ({ openBlockers = [], ...change } = {}) =>
  checkPullRequest({
    body: good,
    template,
    files: ["lib/a.ts"],
    commits: ["abc1234def"],
    tickets: closedTickets(change.body === undefined ? good : change.body).map((number) => ({
      number,
      openBlockers,
      problems: [],
    })),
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
  failsWith({ openBlockers: [11, 9] }, /#12 is still blocked by #11, #9/);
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
  for (const excuse of ["Not needed", "N/A: additive only", "pending", "see 20261226", "defaced column", "\n\nMore text."]) {
    failsWith(
      { files, body: good.replace("**Second review:**", `**Second review:** ${excuse}`) },
      /migration/,
    );
  }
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

test("finds the blockers written in a ticket", () => {
  const reads = (body, numbers, unreadable = []) =>
    assert.deepEqual(writtenBlockers(body), { numbers, unreadable }, body);
  const form = "### Spec\n\ndocs/specs/a.md #7\n\n### Blocked by\n\n#12, #13\n\n### Notes\n\n#14";
  reads(form, [12, 13]);
  reads(form.replaceAll("\n", "\r\n"), [12, 13]);
  reads("## Blocked by\n\n- #3\n- [ ] #4 - Add OAuth2", [3, 4]);
  reads("Blocked by: #1, #2 and #3\n\nSee #5", [1, 2, 3]);
  reads("**Blocked by:** #1", [1]);
  reads("Blocked by #1", [1]);
  reads("Blocked by:\n\n- #1\n- #2\n\nSee #5", [1, 2]);
  reads("Blocked by: #3\n- #4\n\nSee #5", [3, 4]);
  reads("**Blocked by**\n\n- #3", [3]);
  reads("## Blocked by: #3", [3]);
  reads("Blocked by: GH-3", [], ["GH-3"]);
  reads("Blocked by:\nGH-3", [], ["GH-3"]);
  reads("Blocked by:\n\nGH-3", [], ["GH-3"]);
  reads("Blocked by issue #3", [], ["issue #3"]);
  reads("Blocked by 2FA rollout", []);
  reads("### Blocked by\n\n1. #3\n2. #4: Upgrade to Node 24", [3, 4]);
  for (const none of ["none", "None (was #5)", "_No response_", ""])
    reads("### Blocked by\n\n" + none, []);
  reads(null, []);
  for (const other of [
    "12",
    "GH-12",
    "o/r#12",
    "https://github.com/o/r/issues/12",
    "Part of #3",
    "#3, 4",
    "#3, part of #1",
    "#3 or 4",
    "#3 / 4",
    "None yet, but #5 must land first",
  ])
    reads("### Blocked by\n\n" + other, [], [other]);
});

test("a project without a template fails, except for a spec", () => {
  failsWith({ template: null }, /no \.github\/pull_request_template\.md/);
  assert.deepEqual(run({ template: null, body: "", files: ["docs/specs/a.md"] }), []);
});

// Runs the action itself against a fake GitHub API.
async function runAction(routes) {
  const server = createServer((request, response) => {
    const path = request.url.replace("/repos/o/r/", "").replace("?per_page=100&page=1", "");
    const found = routes[path];
    response.statusCode = found === undefined ? 404 : (found.status ?? 200);
    response.end(typeof found === "string" ? found : JSON.stringify(found ?? {}));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const folder = mkdtempSync(join(tmpdir(), "pr-check-"));
  const event = join(folder, "event.json");
  writeFileSync(event, JSON.stringify({ pull_request: { number: 1 } }));
  try {
    return await new Promise((resolve) =>
      execFile(
        process.execPath,
        [fileURLToPath(new URL("../pr-check/index.mjs", import.meta.url))],
        {
          env: {
            ...process.env,
            GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
            GITHUB_REPOSITORY: "o/r",
            GITHUB_EVENT_PATH: event,
            INPUT_TOKEN: "test",
          },
        },
        (error, stdout) => resolve({ code: error?.code ?? 0, stdout }),
      ),
    );
  } finally {
    server.close();
    rmSync(folder, { recursive: true });
  }
}

const templateAt = (ref) => `contents/.github/pull_request_template.md?ref=${ref}`;
const routes = {
  "pulls/1": { body: good, base: { ref: "main" }, head: { sha: "abc" } },
  "pulls/1/files": [{ filename: "lib/a.ts" }],
  "pulls/1/commits": [{ sha: "abc1234def" }],
  [templateAt("main")]: template,
  "issues/12": { number: 12, state: "open", body: "### Blocked by\n\n#11, #10" },
  "issues/11": { number: 11, state: "open" },
  "issues/10": { number: 10, state: "closed" },
};

test("the action finds open blockers that are linked or written", async () => {
  const written = await runAction(routes);
  assert.equal(written.code, 1);
  assert.match(written.stdout, /#12 is still blocked by #11\./);
  assert.match(written.stdout, /::warning::.*#12/);

  const both = await runAction({
    ...routes,
    "issues/12/dependencies/blocked_by": [
      { number: 9, state: "open" },
      { number: 11, state: "open" },
    ],
  });
  assert.match(both.stdout, /#12 is still blocked by #9, #11\./);

  const closed = await runAction({ ...routes, "issues/11": { number: 11, state: "closed" } });
  assert.equal(closed.code, 0, closed.stdout);
});

test("the action uses the pull request's template only when the target has none", async () => {
  const unblocked = { ...routes, "issues/12": { number: 12, state: "open", body: null } };
  const { [templateAt("main")]: _, ...setup } = unblocked;
  const first = await runAction({ ...setup, [templateAt("abc")]: template });
  assert.equal(first.code, 0, first.stdout);

  const extra = `${template}\n- [ ] Only on the target`;
  const later = await runAction({
    ...unblocked,
    [templateAt("main")]: extra,
    [templateAt("abc")]: template,
  });
  assert.match(later.stdout, /missing: "Only on the target"/);

  const none = await runAction(setup);
  assert.match(none.stdout, /no \.github\/pull_request_template\.md/);
});

test("a wrong issue number is named and doesn't hide other problems", async () => {
  const body = good.replace("Nothing to fix", "");
  const { "issues/11": _, ...missing } = { ...routes, "pulls/1": { ...routes["pulls/1"], body } };
  const blocker = await runAction(missing);
  assert.match(blocker.stdout, /#12 says it is blocked by #11, which doesn't exist/);
  assert.match(blocker.stdout, /"Outcome" is empty/);

  const { "issues/12": __, ...noTicket } = missing;
  const ticket = await runAction(noTicket);
  assert.match(ticket.stdout, /Ticket #12 doesn't exist/);
  assert.match(ticket.stdout, /"Outcome" is empty/);

  const forbidden = await runAction({
    ...missing,
    "issues/12/dependencies/blocked_by": { status: 403 },
  });
  assert.equal(forbidden.code, 1);
  assert.match(forbidden.stdout, /Could not check #12\..*HTTP 403/);
  assert.match(forbidden.stdout, /"Outcome" is empty/);

  const unreadable = await runAction({
    ...routes,
    "issues/12": { number: 12, state: "open", body: "### Blocked by\n\nGH-11" },
  });
  assert.equal(unreadable.code, 1);
  assert.match(unreadable.stdout, /Can't read "GH-11" under "Blocked by" in #12/);
});

test("the latest commit counts even when GitHub doesn't list it", async () => {
  const latest = "fed9876abc";
  const result = await runAction({
    ...routes,
    "pulls/1": {
      ...routes["pulls/1"],
      body: good.replace("**Second review:**", "**Second review:** fed9876, no findings"),
      head: { sha: latest },
    },
    "pulls/1/files": [{ filename: "supabase/migrations/1.sql" }],
    "issues/12": { number: 12, state: "open", body: null },
  });
  assert.equal(result.code, 0, result.stdout);
});
