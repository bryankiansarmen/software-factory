import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "../templates/base/.claude/hooks/gates.mjs";

const on = (branch) => (line) => check(line, ".", () => branch);

const blocked = [
  "gh pr merge 12 --squash",
  "npm test && gh pr merge 12",
  "gh pr review 3 --approve",
  "gh api -X PUT repos/o/r/pulls/3/merge",
  "gh api repos/o/r/branches/main/protection --method DELETE",
  "gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'",
  "gh release create v1",
  "gh workflow run release.yml",
  "gh repo edit --visibility public",
  "git push origin main",
  "git push origin HEAD:main",
  "git push origin feat:refs/heads/main",
  "git -C ../app push origin main",
  "git push --force-with-lease origin feat",
  "git push -f origin feat",
  "git push origin +feat",
  "git push origin :feat",
  "vercel --prod",
  "npx vercel@latest deploy --prod",
  "npx --yes vercel deploy --target=production",
  "vercel promote abc",
  "supabase db push",
  "npx supabase db reset --linked",
  "supabase functions deploy hello",
  "npm publish",
  'bash -c "gh pr merge 1"',
  'powershell.exe -NoProfile -Command "vercel --prod"',
  "CI=1 gh pr merge 1",
  "gh pr \\\n merge 1",
  "(gh pr merge 1)",
];

const allowed = [
  "git push -u origin feat/login",
  "git push origin fix/main-menu",
  "git commit -m 'explain why gh pr merge is blocked'",
  "git status && git diff main",
  "gh pr create --title 'x' --body 'y'",
  "gh pr view 3",
  "gh pr checks 3",
  "gh issue create --title 'vercel --prod'",
  "gh api repos/o/r/branches/main/protection",
  "gh api --method POST repos/o/r/issues/4/dependencies/blocked_by -F issue_id=9",
  "vercel deploy",
  "supabase db push --local",
  "supabase db reset",
  "supabase start",
  "npm run build",
  "",
];

for (const line of blocked) test(`blocks: ${line}`, () => assert.ok(on("feat")(line)));
for (const line of allowed) test(`allows: ${line}`, () => assert.equal(on("feat")(line), null));

test("a bare push depends on the current branch", () => {
  for (const line of ["git push", "git push origin", "git push -u origin HEAD"]) {
    assert.ok(on("main")(line), line);
    assert.equal(on("feat")(line), null, line);
  }
});

const hook = fileURLToPath(new URL("../templates/base/.claude/hooks/gates.mjs", import.meta.url));
const run = (input) => spawnSync(process.execPath, [hook], { input, encoding: "utf8" });

test("as a hook, exits 2 with a reason when blocking and 0 otherwise", () => {
  const event = (command) => JSON.stringify({ cwd: ".", tool_input: { command } });
  const denied = run(event("gh pr merge 1"));
  assert.equal(denied.status, 2);
  assert.match(denied.stderr, /Blocked/);
  assert.equal(run(event("git status")).status, 0);
});

test("as a hook, blocks when its input is unreadable", () => {
  assert.equal(run("not json").status, 2);
});
