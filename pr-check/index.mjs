import { readFileSync } from "node:fs";
import { checkPullRequest, closedTickets } from "./check.mjs";

const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_EVENT_PATH } = process.env;

async function get(path, accept = "application/vnd.github+json") {
  const response = await fetch(
    `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`,
    {
      headers: {
        accept,
        authorization: `Bearer ${process.env.INPUT_TOKEN}`,
        "x-github-api-version": "2022-11-28",
      },
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
  return accept.includes("raw") ? response.text() : response.json();
}

async function getAll(path) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const rows = await get(`${path}?per_page=100&page=${page}`);
    all.push(...rows);
    if (rows.length < 100) return all;
  }
}

// Stops text from the description being read as a workflow command.
const escape = (text) =>
  text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

try {
  const event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
  const { number } = event.pull_request;
  // Read again, because a re-run gets the description from the first run.
  const pr = await get(`pulls/${number}`);
  const [files, template] = await Promise.all([
    getAll(`pulls/${number}/files`),
    // From the target branch, so a pull request can't loosen its own rules.
    get(
      `contents/.github/pull_request_template.md?ref=${encodeURIComponent(pr.base.ref)}`,
      "application/vnd.github.raw+json",
    ),
  ]);

  const openBlockers = {};
  for (const ticket of closedTickets(pr.body)) {
    const blockers = await getAll(`issues/${ticket}/dependencies/blocked_by`);
    openBlockers[ticket] = blockers
      .filter((blocker) => blocker.state === "open")
      .map((blocker) => blocker.number);
  }

  const problems = checkPullRequest({
    body: pr.body,
    template,
    files: files.map((file) => file.filename),
    openBlockers,
  });
  for (const problem of problems) console.log(`::error::${escape(problem)}`);
  if (problems.length) process.exitCode = 1;
  else console.log("The pull request has everything it needs.");
} catch (error) {
  console.log(`::error::${escape(`The check could not run. ${error.message}`)}`);
  process.exitCode = 1;
}
