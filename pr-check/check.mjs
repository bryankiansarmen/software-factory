// The rules for a pull request's description. No network access, so the tests
// can run them directly. index.mjs collects the input.

const DOCS_ONLY = /^(docs\/|GLOSSARY\.md$)/;
const MIGRATION = /(^|\/)migrations\//;
const CLOSES = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+#(\d+)\b/gi;
const NO_TICKET = /^No ticket:[ \t]*\S/im;
const EMPTY = /^(n\/?a|none|no|not needed|not applicable|todo|tbd|-)?\W*$/i;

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

export function closedTickets(body) {
  return [
    ...new Set([...readable(body).matchAll(CLOSES)].map((m) => Number(m[1]))),
  ];
}

/**
 * @param {object} pr
 * @param {string | null} pr.body
 * @param {string} pr.template The project's pull request template.
 * @param {string[]} pr.files Paths the pull request changes.
 * @param {Record<number, number[]>} pr.openBlockers Open blockers by ticket.
 * @returns {string[]} The problems, empty when there are none.
 */
export function checkPullRequest({ body, template, files, openBlockers }) {
  // The owner's approval is the review of a spec.
  if (files.length && files.every((file) => DOCS_ONLY.test(file))) return [];

  const problems = [];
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
  if (
    files.some((file) => MIGRATION.test(file)) &&
    EMPTY.test(field(review, "Second review"))
  ) {
    problems.push(
      'Review: this changes a migration, so "Second review" needs the result of a review from a new session.',
    );
  }

  return problems;
}
