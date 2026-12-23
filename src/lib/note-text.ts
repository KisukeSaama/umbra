import { parseMarkdown, plainText } from "@/lib/markdown";

/**
 * Where a note may be cut.
 *
 * Only ever on a blank line, between two blocks, so both halves are still
 * whole Markdown: a cut inside a sentence or a fenced block would draw marks
 * instead of what they mean.
 */

/** What sits on a picture and is still read at a glance. */
const ON_PICTURE = 240;
/** From here a note in the journal opens in place instead of standing full. */
const LONG = 420;
/** How much of a long note is shown before it is opened. */
const LEAD = 160;

/** The blocks of a note, as source, a fenced one never split in two. */
function chunks(content: string): string[] {
  const result: string[] = [];
  let open: string[] = [];
  let fenced = false;

  for (const line of content.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (line.trim() === "" && !fenced) {
      if (open.length > 0) result.push(open.join("\n"));
      open = [];
    } else open.push(line);
  }
  if (open.length > 0) result.push(open.join("\n"));
  return result;
}

const isProse = (source: string) =>
  parseMarkdown(source).every((block) => block.type === "paragraph");

/**
 * The front of the page: the words set over the picture, and the ones read on
 * paper under it. A short note stands whole on the picture; a longer one gives
 * its first paragraph, when that is a paragraph and short enough to be one
 * glance, and carries on below without saying anything twice.
 */
export function splitFront(content: string): {
  over: string | null;
  below: string | null;
} {
  if (plainText(content).length <= ON_PICTURE && isProse(content))
    return { over: content || null, below: null };

  const [first, ...rest] = chunks(content);
  if (!first) return { over: null, below: null };
  if (!isProse(first) || plainText(first).length > ON_PICTURE)
    return { over: null, below: content };
  return { over: first, below: rest.join("\n\n") || null };
}

/** A note in the journal: what is read at once, and what opens under it. */
export function splitLong(content: string): {
  lead: string;
  rest: string | null;
} {
  if (plainText(content).length <= LONG) return { lead: content, rest: null };

  const parts = chunks(content);
  let taken = 1;
  while (
    taken < parts.length &&
    plainText(parts.slice(0, taken).join("\n\n")).length < LEAD
  )
    taken += 1;
  return {
    lead: parts.slice(0, taken).join("\n\n"),
    rest: parts.slice(taken).join("\n\n") || null,
  };
}
