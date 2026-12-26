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

async function getOrNull(request) {
  try {
    return await request();
  } catch (error) {
    // GitHub answers 410 for a deleted issue.
    if ([404, 410].includes(error.status)) return null;
    throw error;
  }
}

const getTemplate = (ref) =>
  getOrNull(() =>
    get(
      `contents/.github/pull_request_template.md?ref=${encodeURIComponent(ref)}`,
      "application/vnd.github.raw+json",
    ),
  );

const getIssue = (number) => getOrNull(() => get(`issues/${number}`));

async function readTicket(ticket) {
  const issue = await getIssue(ticket);
  if (!issue) {
    const problem = `Ticket #${ticket} doesn't exist, or this check can't read it.`;
    return { number: ticket, openBlockers: [], problems: [problem] };
  }

  const { numbers, unreadable } = writtenBlockers(issue.body);
  const problems = unreadable.map(
    (entry) =>
      `Can't read "${entry}" under "Blocked by" in #${ticket}. Write it as "#3, #4" or "none".`,
  );

  let linked = await getOrNull(() =>
    getAll(`issues/${ticket}/dependencies/blocked_by`),
  );
  if (!linked) {
    linked = [];
    console.log(
      `::warning::GitHub's linked blockers for #${ticket} were not found. Only its text was checked.`,
    );
  }

  const written = await Promise.all(numbers.map(getIssue));
  numbers.forEach((number, i) => {
    if (!written[i])
      problems.push(
        `#${ticket} says it is blocked by #${number}, which doesn't exist or can't be read.`,
      );
  });

  const open = [...linked, ...written].filter((blocker) => blocker?.state === "open");
  const openBlockers = [...new Set(open.map(({ number }) => number))];
  return { number: ticket, openBlockers, problems };
}

// A ticket that can't be read must not hide the pull request's other problems.
const tryReadTicket = (ticket) =>
  readTicket(ticket).catch((error) => ({
    number: ticket,
    openBlockers: [],
    problems: [`Could not check #${ticket}. ${error.message}`],
  }));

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
  const [files, commits] = await Promise.all([
    getAll(`pulls/${number}/files`),
    getAll(`pulls/${number}/commits`),
  ]);
  // From the target branch, so a pull request can't loosen its own rules. The
  // one that first adds the template is checked against its own copy.
  const template =
    (await getTemplate(pr.base.ref)) ?? (await getTemplate(pr.head.sha));

  const tickets = await Promise.all(closedTickets(pr.body).map(tryReadTicket));

  const problems = checkPullRequest({
    body: pr.body,
    template,
    files: files.map((file) => file.filename),
    // GitHub lists at most 250 commits, which can leave out the latest.
    commits: [...commits.map((commit) => commit.sha), pr.head.sha],
    tickets,
  });
  for (const problem of problems) console.log(`::error::${escape(problem)}`);
  if (problems.length) process.exitCode = 1;
  else console.log("The pull request has everything it needs.");
} catch (error) {
  console.log(`::error::${escape(`The check could not run. ${error.message}`)}`);
  process.exitCode = 1;
}
