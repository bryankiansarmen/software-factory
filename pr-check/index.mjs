import { readFileSync } from "node:fs";
import { checkPullRequest, closedTickets, writtenBlockers } from "./check.mjs";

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
  if (!response.ok) {
    const error = new Error(`GET ${path}: HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return accept.includes("raw") ? response.text() : response.json();
}

async function getOr(fallback, request) {
  try {
    return await request();
  } catch (error) {
    if (error.status === 404) return fallback;
    throw error;
  }
}

const getTemplate = (ref) =>
  getOr(null, () =>
    get(
      `contents/.github/pull_request_template.md?ref=${encodeURIComponent(ref)}`,
      "application/vnd.github.raw+json",
    ),
  );

async function getOpenBlockers(ticket) {
  const { body } = await get(`issues/${ticket}`);
  const [linked, written] = await Promise.all([
    // The ticket exists, so a 404 means dependencies aren't available here.
    getOr([], () => getAll(`issues/${ticket}/dependencies/blocked_by`)),
    Promise.all(writtenBlockers(body).map((number) => get(`issues/${number}`))),
  ]);
  const open = [...linked, ...written].filter(({ state }) => state === "open");
  return [...new Set(open.map(({ number }) => number))];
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
  const files = await getAll(`pulls/${number}/files`);
  // From the target branch, so a pull request can't loosen its own rules. The
  // one that first adds the template is checked against its own copy.
  const template =
    (await getTemplate(pr.base.ref)) ?? (await getTemplate(pr.head.sha));

  const openBlockers = {};
  for (const ticket of closedTickets(pr.body)) {
    openBlockers[ticket] = await getOpenBlockers(ticket);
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
