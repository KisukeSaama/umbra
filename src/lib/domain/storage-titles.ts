import type { StorageNode } from "@/lib/db/schema";
import { SEASON_FOLDER } from "@/lib/domain/storage-room";
import { searchableTitle } from "@/lib/search-sites";
import { storageSearchTitle } from "@/lib/storage-search";

/**
 * The measured tree, read as titles.
 *
 * The map speaks in folders and the person freeing space thinks in films and
 * series. This is the translation: which folders are titles, which title of
 * the index each one is, and in what order they are worth looking at. Pure, so
 * the rules are tested on a tree written by hand.
 */

export const TITLE_ORDERS = ["heaviest", "oldest", "unrequested"] as const;
export type TitleOrder = (typeof TITLE_ORDERS)[number];
export const TITLE_KINDS = ["all", "movie", "tv"] as const;
export type TitleKindFilter = (typeof TITLE_KINDS)[number];

/** One title folder, addressed the way the explorer and the routes take it. */
export type TitleFolder = {
  volume: string;
  /** Names from the volume root down to the folder that holds this one. */
  path: string[];
  name: string;
  bytes: number;
  kind: "movie" | "tv";
  /** Season folders directly under it. */
  seasons: number;
  /** The definition, when a folder name says it. */
  quality: string | null;
};

/** A name the index knows a title by. */
export type KnownTitle = {
  kind: "movie" | "tv";
  title: string;
  year: number | null;
};

const SERIES_LIBRARY = /s[eé]rie|show|\btv\b|anim[eé]|dorama|drama/i;
const QUALITY = /\b(2160p|4k|uhd|1080p|720p|576p|480p)\b/i;
const YEAR = /^(.*\S)\s+((?:19|20)\d{2})$/;

/**
 * Every title folder of the tree.
 *
 * A library holds titles; a folder of a library whose name is only a shelf
 * ("4K", "Films") holds more of them, so it is opened rather than listed.
 */
export function titleFolders(roots: StorageNode[]): TitleFolder[] {
  const found: TitleFolder[] = [];

  const read = (
    volume: string,
    library: string,
    path: string[],
    nodes: StorageNode[],
  ) => {
    for (const node of nodes) {
      if (node.kind !== "directory" || node.bytes <= 0) continue;
      const children = node.children ?? [];
      const seasons = children.filter((child) =>
        SEASON_FOLDER.test(child.name),
      ).length;
      if (
        seasons === 0 &&
        children.length > 0 &&
        storageSearchTitle([node.name]) === ""
      ) {
        read(volume, library, [...path, node.name], children);
        continue;
      }
      found.push({
        volume,
        path,
        name: node.name,
        bytes: node.bytes,
        kind: seasons > 0 || SERIES_LIBRARY.test(library) ? "tv" : "movie",
        seasons,
        quality: qualityOf([node, ...children]),
      });
    }
  };

  for (const root of roots)
    for (const library of root.children ?? [])
      read(root.name, library.name, [library.name], library.children ?? []);

  return found;
}

function qualityOf(nodes: StorageNode[]): string | null {
  for (const node of nodes) {
    const said = QUALITY.exec(node.name)?.[1].toLowerCase();
    if (said) return said === "2160p" || said === "uhd" ? "4K" : label(said);
  }
  return null;
}

const label = (quality: string) => (quality === "4k" ? "4K" : quality);

/** The title and the year a folder name carries, release details aside. */
export function parseFolderName(name: string): {
  title: string;
  year: number | null;
} {
  const cleaned = storageSearchTitle([name]);
  const dated = YEAR.exec(cleaned);
  return dated
    ? { title: dated[1], year: Number(dated[2]) }
    : { title: cleaned, year: null };
}

/**
 * A folder name without the brackets trailing it, for a line that prints the
 * year beside it. The spelling is the folder's own, which `parseFolderName`
 * flattens to compare.
 */
export function shortName(name: string): string {
  return name.replace(/(?:\s*(?:\([^()]*\)|\[[^[\]]*\]))+$/, "").trim() || name;
}

const fold = (title: string) => searchableTitle(title).toLowerCase();

/** The index, laid out to be asked by folder name. */
export function indexTitles<T extends KnownTitle>(
  known: readonly T[],
): ReadonlyMap<string, T[]> {
  const index = new Map<string, T[]>();
  for (const entry of known) {
    const key = fold(entry.title);
    if (!key) continue;
    const same = index.get(key);
    if (same) same.push(entry);
    else index.set(key, [entry]);
  }
  return index;
}

/**
 * The title a folder holds, or null rather than a guess.
 *
 * The whole name is tried first, since "Blade Runner 2049" ends with a year
 * that is not one. A dated folder accepts a year of difference, which is how
 * far two catalogues disagree on a release, and picks the closest; an undated
 * one is only matched when a single title answers to the name. The wrong
 * poster over a delete button is worse than none.
 */
export function matchFolder<T extends KnownTitle>(
  folder: Pick<TitleFolder, "name" | "kind" | "seasons">,
  index: ReadonlyMap<string, T[]>,
): T | null {
  const { title, year } = parseFolderName(folder.name);
  if (!title) return null;
  // Season folders are proof of a series. Without them the library's name is
  // only a hint, so it orders the candidates instead of excluding any.
  const fits = (entry: T) => folder.seasons === 0 || entry.kind === "tv";
  const closest = (entries: T[]) =>
    entries.length > 1
      ? (single(entries.filter((entry) => entry.kind === folder.kind)) ?? null)
      : (entries[0] ?? null);

  if (year !== null) {
    const whole = (index.get(fold(`${title} ${year}`)) ?? []).filter(fits);
    if (whole.length > 0) return closest(whole);

    const named = (index.get(fold(title)) ?? []).filter(fits);
    for (const gap of [0, 1]) {
      const dated = named.filter(
        (entry) => entry.year !== null && Math.abs(entry.year - year) === gap,
      );
      if (dated.length > 0) return closest(dated);
    }
    return single(named.filter((entry) => entry.year === null)) ?? null;
  }

  return closest((index.get(fold(title)) ?? []).filter(fits));
}

function single<T>(entries: T[]): T | undefined {
  return entries.length === 1 ? entries[0] : undefined;
}

/** What the ranking needs to know of a title. */
export type RankedTitle = Pick<TitleFolder, "bytes" | "kind" | "name"> & {
  addedAt: Date | null;
  requested: boolean;
};

/**
 * The titles in the order asked for.
 *
 * Weight settles every tie and leads two orders out of three: the point is the
 * room gained. A title whose arrival is unknown goes last among the oldest,
 * since nothing says it is old.
 */
export function rankTitles<T extends RankedTitle>(
  titles: readonly T[],
  { order, kind }: { order: TitleOrder; kind: TitleKindFilter },
): T[] {
  const heavier = (a: T, b: T) =>
    b.bytes - a.bytes || a.name.localeCompare(b.name);
  const kept = titles.filter(
    (title) =>
      (kind === "all" || title.kind === kind) &&
      (order !== "unrequested" || !title.requested),
  );
  if (order !== "oldest") return kept.sort(heavier);
  return kept.sort(
    (a, b) =>
      (a.addedAt?.getTime() ?? Infinity) - (b.addedAt?.getTime() ?? Infinity) ||
      heavier(a, b),
  );
}

/**
 * The tree without what was just deleted.
 *
 * The next walk is hours away, and until then a deleted title would still head
 * the ranking. Only folders are known to the tree, so a deleted file changes
 * nothing here. Null when none of the names was on the map.
 */
export function withoutEntries(
  roots: StorageNode[],
  volume: string,
  path: string[],
  names: readonly string[],
): StorageNode[] | null {
  const gone = new Set(names);

  const prune = (node: StorageNode, below: string[]): StorageNode | null => {
    const children = node.children ?? [];
    if (below.length === 0) {
      const freed = children
        .filter((child) => gone.has(child.name))
        .reduce((total, child) => total + child.bytes, 0);
      const kept = children.filter((child) => !gone.has(child.name));
      if (kept.length === children.length) return null;
      return { ...node, bytes: node.bytes - freed, children: kept };
    }
    const [next, ...rest] = below;
    const child = children.find((one) => one.name === next);
    const pruned = child ? prune(child, rest) : null;
    if (!child || !pruned) return null;
    return {
      ...node,
      bytes: node.bytes - (child.bytes - pruned.bytes),
      children: children.map((one) => (one === child ? pruned : one)),
    };
  };

  const root = roots.find((one) => one.name === volume);
  const pruned = root ? prune(root, path) : null;
  return pruned ? roots.map((one) => (one === root ? pruned : one)) : null;
}
