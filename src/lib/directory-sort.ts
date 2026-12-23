/**
 * How the directory of accounts is read, one column at a time.
 *
 * Carried in the query string as the name of a column, with a minus in front
 * when it is read backwards. Nothing means the last sign-in first, which is
 * what the page is opened for.
 */
export const DIRECTORY_COLUMNS = [
  "name",
  "who",
  "seen",
  "requests",
  "since",
] as const;
export type DirectoryColumn = (typeof DIRECTORY_COLUMNS)[number];
export type DirectorySort = { column: DirectoryColumn; descending: boolean };

export const DEFAULT_DIRECTORY_SORT: DirectorySort = {
  column: "seen",
  descending: true,
};

/** The end a column is first read from: the most requests, the first letter. */
const DESCENDS_FIRST: readonly DirectoryColumn[] = ["seen", "requests"];

export function parseDirectorySort(
  value: string | null | undefined,
): DirectorySort {
  const raw = value ?? "";
  const descending = raw.startsWith("-");
  const name = descending ? raw.slice(1) : raw;
  const column = DIRECTORY_COLUMNS.find((one) => one === name);
  return column ? { column, descending } : DEFAULT_DIRECTORY_SORT;
}

export function isDefaultDirectorySort({ column, descending }: DirectorySort) {
  return (
    column === DEFAULT_DIRECTORY_SORT.column &&
    descending === DEFAULT_DIRECTORY_SORT.descending
  );
}

/**
 * What pressing the head of a column asks for: that column, then the same
 * backwards, then the order the page opens on. `null` is that last one, which
 * carries no parameter.
 */
export function nextDirectorySort(
  current: DirectorySort,
  column: DirectoryColumn,
): string | null {
  const first = DESCENDS_FIRST.includes(column);
  const next =
    current.column !== column
      ? first
      : current.descending === first
        ? !first
        : null;
  if (next === null || isDefaultDirectorySort({ column, descending: next }))
    return null;
  return `${next ? "-" : ""}${column}`;
}
