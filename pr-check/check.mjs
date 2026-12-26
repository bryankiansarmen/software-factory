// The rules for a pull request's description. No network access, so the tests
// can run them directly. index.mjs collects the input.

const DOCS_ONLY = /^(docs\/|GLOSSARY\.md$)/;
const MIGRATION = /(^|\/)migrations\//;
const CLOSES = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+#(\d+)\b/gi;
const NO_TICKET = /^No ticket:[ \t]*\S/im;
const EMPTY = /^(n\/?a|none|no|not needed|not applicable|todo|tbd|-)?\W*$/i;

const BLOCKED_BY_HEADING = /^#{1,6}[ \t]+Blocked by:?[ \t]*$/i;
const BLOCKED_BY_LABEL =
  /^[ \t]*(?:[-*][ \t]+)?\**Blocked by\**(?::\**[ \t]*(.*)|[ \t]+(#?\d.*))$/i;
const NO_BLOCKERS = /^(none|nothing|n\/a)\b/i;
const MORE_ISSUES = /#\d|\/(issues|pull)\/\d|\bGH-\d|^\s*(,|&|and\b)\s*\d/i;
const COMMIT = /\b[0-9a-f]{7,40}\b/gi;

const withoutComments = (text) => text.replace(/<!--[\s\S]*?(-->|$)/g, "");
const readable = (text) =>
  withoutComments((text ?? "").replace(/\r\n/g, "\n")).replace(
    /^(```|~~~)[\s\S]*?^\1.*$/gm,
    "",
  );

function section(body, name) {
  const parts = body.split(/^##[ \t]+(.+?)[ \t]*$/m);
  const at = parts.findIndex(
    (part, i) => i % 2 === 1 && part.toLowerCase() === name.toLowerCase(),
  );
  return at === -1 ? null : parts[at + 1];
}

function items(text) {
  const found = [];
  for (const line of (text ?? "").split("\n")) {
    const item = line.match(/^\s*[-*] \[([ xX])\]\s*(.*)$/);
    if (item) found.push({ done: item[1] !== " ", text: item[2].trim() });
    // An indented line continues the item above it.
    else if (found.length && /^\s+\S/.test(line))
      found.at(-1).text += ` ${line.trim()}`;
  }
  return found;
}

const plain = (text) => text.replace(/[`*]/g, "").replace(/\s+/g, " ").toLowerCase();

// The text after "**Label:**", up to the next label. Other bold text belongs to
// the field, so findings can be a list.
function field(text, label) {
  const parts = (text ?? "").split(
    /^[ \t]*(?:[-*][ \t]+)?\*\*(Reviewed|Findings|Outcome|Second review):?\*\*:?/im,
  );
  const at = parts.findIndex(
    (part, i) => i % 2 === 1 && part.toLowerCase() === label.toLowerCase(),
  );
  return at === -1 ? "" : parts[at + 1].trim();
}

const issueNumbers = (matches) => [...new Set([...matches].map((m) => Number(m[1])))];

export function closedTickets(body) {
  return issueNumbers(readable(body).matchAll(CLOSES));
}

// A ticket names its blockers under a "Blocked by" heading, which the ticket form
// creates, or after a "Blocked by:" label, on the same line or in a list below it.
function blockerLines(text) {
  const found = [];
  let inside = null;
  for (const line of text.split("\n")) {
    const label = line.match(BLOCKED_BY_LABEL);
    if (BLOCKED_BY_HEADING.test(line)) inside = "heading";
    else if (label) {
      const rest = (label[1] ?? label[2]).trim();
      if (rest) found.push(rest);
      inside = rest ? null : "label";
    } else if (/^#{1,6}[ \t]/.test(line)) inside = null;
    else if (inside === "label" && line.trim() && !/^\s*([-*]\s|#?\d)/.test(line)) inside = null;
    else if (inside) found.push(line);
  }
  return found;
}

/**
 * The blockers written in a ticket's text, open or not. Lines that name an issue
 * in another way are returned as unreadable, because a guess could miss a blocker.
 */
export function writtenBlockers(ticketBody) {
  const refs = [];
  const unreadable = [];
  for (const line of blockerLines(readable(ticketBody))) {
    const entry = line
      .replace(/^\s*[-*]\s+(\[[ xX]\]\s*)?/, "")
      .replace(/[`*]/g, "")
      .trim();
    if (!/\d/.test(entry) || NO_BLOCKERS.test(entry)) continue;
    const list = entry.match(/^#\d+\b(?:(?:\s*[,&]\s*|\s+and\s+|\s+)#\d+\b)*/i)?.[0];
    if (!list || MORE_ISSUES.test(entry.slice(list.length))) unreadable.push(entry);
    else refs.push(...list.matchAll(/#(\d+)/g));
  }
  return { numbers: issueNumbers(refs), unreadable };
}

/**
 * @param {object} pr
 * @param {string | null} pr.body
 * @param {string | null} pr.template The project's pull request template, null if it has none.
 * @param {string[]} pr.files Paths the pull request changes.
 * @param {string[]} pr.commits Full ids of the pull request's commits.
 * @param {Record<number, number[]>} pr.openBlockers Open blockers by ticket.
 * @param {string[]} pr.ticketProblems Problems found while reading the tickets.
 * @returns {string[]} The problems, empty when there are none.
 */
export function checkPullRequest({
  body,
  template,
  files,
  commits,
  openBlockers,
  ticketProblems,
}) {
  // The owner's approval is the review of a spec.
  if (files.length && files.every((file) => DOCS_ONLY.test(file))) return [];

  const problems = [];
  if (template === null) {
    problems.push("The project has no .github/pull_request_template.md. Add it.");
  }
  const text = readable(body);

  const tickets = closedTickets(body);
  if (!tickets.length && !NO_TICKET.test(text)) {
    problems.push('No ticket. Add "Closes #12", or "No ticket: <reason>".');
  }
  for (const ticket of tickets) {
    const blockers = openBlockers[ticket] ?? [];
    if (blockers.length) {
      const list = blockers.map((n) => `#${n}`).join(", ");
      problems.push(
        `#${ticket} is still blocked by ${list}. Close it when it is done, then re-run this check.`,
      );
    }
  }

  problems.push(...ticketProblems);

  const checklist = items(section(text, "Checklist"));
  for (const { text: wanted } of items(section(readable(template), "Checklist"))) {
    const item = checklist.find((i) => plain(i.text).startsWith(plain(wanted)));
    if (!item) {
      problems.push(`Checklist item missing: "${wanted}".`);
    } else if (!item.done) {
      const note = item.text.slice(wanted.length);
      if (!/\bN\/A\b\W*\w/i.test(note)) {
        problems.push(
          `Checklist item open: "${wanted}". Tick it, or add "N/A: <reason>" after it.`,
        );
      }
    }
  }

  const review = section(text, "Review");
  if (EMPTY.test(field(review, "Reviewed"))) {
    problems.push('Review: "Reviewed" does not say what was reviewed.');
  }
  // "None" is a fair answer to these two, but blank is not.
  for (const label of ["Findings", "Outcome"]) {
    if (!field(review, label)) problems.push(`Review: "${label}" is empty.`);
  }
  const named = field(review, "Second review").match(COMMIT) ?? [];
  const reviewed = named.some((id) =>
    commits.some((commit) => commit.startsWith(id.toLowerCase())),
  );
  if (files.some((file) => MIGRATION.test(file)) && !reviewed) {
    problems.push(
      'Review: this changes a migration, so "Second review" needs the commit of this pull request that was reviewed in a new session, and the findings.',
    );
  }

  return problems;
}
