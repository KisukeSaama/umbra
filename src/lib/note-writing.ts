/**
 * What the three formatting buttons do to the text being written.
 *
 * Each answers the piece to replace, what goes there and what is selected
 * afterwards, rather than the whole new text: the composer applies it as one
 * typed edit, so the browser's own undo takes it back.
 */
export type TextEdit = {
  from: number;
  to: number;
  insert: string;
  selectFrom: number;
  selectTo: number;
};

const MARK = "**";

/** Bold on, or off when the selection already is. */
export function toggleBold(text: string, from: number, to: number): TextEdit {
  // A double click takes the space after the word with it on some systems, and
  // a mark next to a space is not bold.
  while (from < to && /\s/.test(text[from])) from += 1;
  while (to > from && /\s/.test(text[to - 1])) to -= 1;
  const selected = text.slice(from, to);

  if (
    text.slice(from - MARK.length, from) === MARK &&
    text.slice(to, to + MARK.length) === MARK
  )
    return {
      from: from - MARK.length,
      to: to + MARK.length,
      insert: selected,
      selectFrom: from - MARK.length,
      selectTo: to - MARK.length,
    };

  if (
    selected.length > MARK.length * 2 &&
    selected.startsWith(MARK) &&
    selected.endsWith(MARK)
  ) {
    const inner = selected.slice(MARK.length, -MARK.length);
    return {
      from,
      to,
      insert: inner,
      selectFrom: from,
      selectTo: from + inner.length,
    };
  }

  // The marks hold on one paragraph, so a selection over several is marked
  // line by line.
  const insert = selected.includes("\n")
    ? selected
        .split("\n")
        .map((line) => (line.trim() ? `${MARK}${line.trim()}${MARK}` : line))
        .join("\n")
    : `${MARK}${selected}${MARK}`;
  const single = !selected.includes("\n");
  return {
    from,
    to,
    insert,
    selectFrom: single ? from + MARK.length : from,
    selectTo: single
      ? from + MARK.length + selected.length
      : from + insert.length,
  };
}

/** The lines the selection touches, as a list, or as plain lines again. */
export function toggleList(text: string, from: number, to: number): TextEdit {
  const start = text.lastIndexOf("\n", from - 1) + 1;
  const next = text.indexOf("\n", Math.max(from, to));
  const end = next === -1 ? text.length : next;
  const lines = text.slice(start, end).split("\n");
  const bullet = /^ {0,3}[-*+]\s+/;
  const written = lines.filter((line) => line.trim() !== "");
  const listed =
    written.length > 0 && written.every((line) => bullet.test(line));

  const insert = lines
    .map((line) =>
      listed
        ? line.replace(bullet, "")
        : line.trim() === "" && lines.length > 1
          ? line
          : `- ${line}`,
    )
    .join("\n");
  const caret = start + insert.length;
  return {
    from: start,
    to: end,
    insert,
    // A single line keeps the caret at its end, where the writing goes on.
    selectFrom: lines.length > 1 ? start : caret,
    selectTo: caret,
  };
}

/**
 * What Enter does inside a list: another line of it, or the end of it when the
 * line it is pressed on is still empty. Null anywhere else, where Enter is
 * just Enter.
 */
export function continueList(text: string, caret: number): TextEdit | null {
  const start = text.lastIndexOf("\n", caret - 1) + 1;
  const mark = /^( {0,3}[-*+]\s+)(.*)$/.exec(text.slice(start, caret));
  if (!mark) return null;

  if (mark[2].trim() === "")
    return {
      from: start,
      to: caret,
      insert: "",
      selectFrom: start,
      selectTo: start,
    };
  const insert = `\n${mark[1]}`;
  const after = caret + insert.length;
  return { from: caret, to: caret, insert, selectFrom: after, selectTo: after };
}

/**
 * A link on the selection, or the address' own site as its words when nothing
 * is selected. Null when the address is not one a note may carry.
 */
export function insertLink(
  text: string,
  from: number,
  to: number,
  address: string,
): TextEdit | null {
  const url = address.trim();
  const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  let host: string;
  try {
    const parsed = new URL(full);
    if (!parsed.hostname.includes(".")) return null;
    host = parsed.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  if (/\s/.test(full)) return null;

  // Parentheses and brackets are what the link itself is written with.
  const href = full.replace(/\(/g, "%28").replace(/\)/g, "%29");
  const words =
    text
      .slice(from, to)
      .replace(/[[\]]/g, "")
      .replace(/\s*\n\s*/g, " ")
      .trim() || host;
  const insert = `[${words}](${href})`;
  return {
    from,
    to,
    insert,
    selectFrom: from + insert.length,
    selectTo: from + insert.length,
  };
}
