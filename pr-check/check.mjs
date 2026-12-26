// The rules for a pull request's description. No network access, so the tests
// can run them directly. index.mjs collects the input.

const DOCS_ONLY = /^(docs\/|GLOSSARY\.md$)/;
const MIGRATION = /(^|\/)migrations\//;
const CLOSES = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+#(\d+)\b/gi;
const NO_TICKET = /^No ticket:[ \t]*\S/im;
const EMPTY = /^(n\/?a|none|no|not needed|not applicable|todo|tbd|-)?\W*$/i;

const HEADING = /^ {0,3}#{1,6}[ \t]/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/;
const BLOCKED_BY = /^[\W_]*Blocked by(?![a-z0-9])[*_:\s]*(.*)$/i;
const NO_LONGER_BLOCKED = /^(none|nothing|n\/a)\s*\(was\b[^)]*\)\.?$/i;
const NUMBER = /\b\d+\b/;
const ISSUE_REFERENCE = /#\d|\/(issues|pull)\/\d|\bGH-\d/i;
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

// The lines that say what blocks a ticket. Under a heading, that is everything up
// to the next heading. After a label, it is the paragraph and any list below it.
function blockerLines(text) {
  const found = [];
  let block = null;
  let afterBlank = false;
  for (const line of text.split("\n")) {
    const start = line.match(BLOCKED_BY);
    if (start) {
      block = { heading: HEADING.test(line), empty: !start[1] };
      found.push(start[1]);
    } else if (HEADING.test(line)) {
      block = null;
    } else if (block && line.trim()) {
      const newParagraph = afterBlank && !LIST_ITEM.test(line);
      if (newParagraph && !block.heading && !block.empty) block = null;
      else {
        block.empty = false;
        found.push(line);
      }
    }
    afterBlank = !line.trim();
  }
  return found;
}

// The issues a line names as "#3, #4", which a title may follow. Null if it has a
// number that can't be read that way, because a guess could miss a blocker.
function readBlockers(entry) {
  if (!NUMBER.test(entry) || NO_LONGER_BLOCKED.test(entry)) return [];
  const list = entry.match(/^#\d+\b(?:(?:\s*[,&]\s*|\s+and\s+|\s+)#\d+\b)*/i)?.[0];
  if (!list) return null;
  const rest = entry.slice(list.length);
  const isTitle = /^\s*[-–—:(]/.test(rest) || !NUMBER.test(rest);
  return isTitle && !ISSUE_REFERENCE.test(rest) ? [...list.matchAll(/#(\d+)/g)] : null;
}

/** The blockers written in a ticket's text, open or not, and lines it can't read. */
export function writtenBlockers(ticketBody) {
  const found = [];
  const unreadable = [];
  for (const line of blockerLines(readable(ticketBody))) {
    const entry = line
      .replace(LIST_ITEM, "")
      .replace(/^\[[ xX]\]\s*/, "")
      .replace(/[`*]/g, "")
      .trim();
    const blockers = readBlockers(entry);
    if (blockers) found.push(...blockers);
    else unreadable.push(entry);
  }
  return { numbers: issueNumbers(found), unreadable };
}

/**
 * @param {object} pr
 * @param {string | null} pr.body
 * @param {string | null} pr.template The project's pull request template, null if it has none.
 * @param {string[]} pr.files Paths the pull request changes.
 * @param {string[]} pr.commits Full ids of the pull request's commits.
 * @param {{ number: number, openBlockers: number[], problems: string[] }[]} pr.tickets
 *   The tickets it closes, with any problems found while reading them.
 * @returns {string[]} The problems, empty when there are none.
 */
export function checkPullRequest({
  body,
  template,
  files,
  commits,
  tickets,
}) {
  // The owner's approval is the review of a spec.
  if (files.length && files.every((file) => DOCS_ONLY.test(file))) return [];

  const problems = [];
  if (template === null) {
    problems.push("The project has no .github/pull_request_template.md. Add it.");
  }
  const text = readable(body);

  if (!tickets.length && !NO_TICKET.test(text)) {
    problems.push('No ticket. Add "Closes #12", or "No ticket: <reason>".');
  }
  for (const { number, openBlockers, problems: ticketProblems } of tickets) {
    if (openBlockers.length) {
      const list = openBlockers.map((n) => `#${n}`).join(", ");
      problems.push(
        `#${number} is still blocked by ${list}. Close it when it is done, then re-run this check.`,
      );
    }
    problems.push(...ticketProblems);
  }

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
  const idsInReview = field(review, "Second review").match(COMMIT) ?? [];
  const namesCommit = idsInReview.some((id) =>
    commits.some((commit) => commit.startsWith(id.toLowerCase())),
  );
  if (files.some((file) => MIGRATION.test(file)) && !namesCommit) {
    problems.push(
      'Review: this changes a migration, so "Second review" needs the commit of this pull request that was reviewed in a new session, and the findings.',
    );
  }

  return problems;
}
