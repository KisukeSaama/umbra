"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import type { StorageNode } from "@/lib/db/schema";
import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * What fills the disk, drawn.
 *
 * A percentage answers how full a volume is, which is never the question being
 * asked before a deletion. The question is what is taking the room, and the
 * only honest answer to that is a picture: every rectangle is a directory or a
 * file, its area is its share of the disk, and the big one is the big one.
 *
 * Rectangles are squarified, so they come out closer to squares than to
 * splinters and stay readable. One level of children is drawn inside each tile,
 * which is what makes the shape of a library legible at a glance.
 *
 * The map does not own where it is: it is told, and it says when a tile is
 * opened, so the list of files beside it always stands in the same folder. The
 * address is a volume label and the names below it, which is exactly what the
 * explorer sends to the server, because the two are reading the same disk.
 *
 * It draws in every folder, at any depth. The measurement keeps every
 * directory, and the files of the folder being looked at come from the listing
 * read beside it, so nothing is ever dropped for being too small.
 *
 * The layout is computed in real pixels from the measured box rather than in a
 * normalised square, because a treemap laid out for one aspect ratio and
 * stretched into another is a treemap of splinters. That is also what makes it
 * correct on a phone, where the box is tall rather than wide.
 */

type Rect = { x: number; y: number; w: number; h: number };
type Placed = StorageNode & Rect;

/** Below this a tile cannot hold a name, so it does not get one. */
const LABEL_MIN_WIDTH = 56;
const LABEL_MIN_HEIGHT = 26;
/** From here a name may take two lines, and its size a line of its own. */
const STACK_MIN_HEIGHT = 46;
/** Below this a size would run into the edge. */
const STACK_SIZE_MIN_WIDTH = 66;
/** Below this a name and a size on one line leave nothing of the name. */
const INLINE_SIZE_MIN_WIDTH = 150;
/** The surface showing between two tiles: it separates them, no stroke does. */
const GAP = 2;
/** The line of a tile that says whose children it holds. */
const HEADER_HEIGHT = 24;
/** Below this a tile cannot usefully hold its own children either. */
const NEST_MIN_WIDTH = 96;
const NEST_MIN_HEIGHT = 68;

/**
 * The measured node at an address, or null when the walk never saw it.
 *
 * Every directory the last walk found is kept, so this only comes back empty
 * for a folder made since then. Saying so is the honest answer; an empty box
 * pretending to be a measurement is not.
 */
export function nodeAt(
  roots: StorageNode[],
  volume: string | null,
  path: string[],
): StorageNode | null {
  if (volume === null)
    return {
      name: "",
      kind: "directory",
      bytes: roots.reduce((total, root) => total + root.bytes, 0),
      children: roots,
    };

  let node = roots.find((root) => root.name === volume) ?? null;
  for (const name of path)
    node = node?.children?.find((child) => child.name === name) ?? null;
  return node;
}

export function StorageTreemap({
  roots,
  volume,
  path,
  files,
  onOpen,
  hovered,
  onHover,
}: {
  roots: StorageNode[];
  volume: string | null;
  path: string[];
  /**
   * The files of this very folder, as the listing beside the map read them.
   * The measurement carries directories alone, so this is where the leaves of
   * the picture come from, live rather than one scan old.
   */
  files: StorageNode[];
  /** A directory tile was clicked: its name is one step below the address. */
  onOpen: (name: string) => void;
  hovered: string | null;
  onHover: (name: string | null) => void;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  // The box is sized by CSS; the layout follows it, and follows it again when
  // the window changes or the sidebar drawer opens over it.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const current = useMemo(
    () => nodeAt(roots, volume, path),
    [roots, volume, path],
  );
  // Directories as they were measured, files as they are on the disk now.
  const children = useMemo(
    () => [...(current?.children ?? []), ...files],
    [current, files],
  );

  const placed = useMemo(
    () =>
      size.width > 0 && size.height > 0
        ? squarify(children, { x: 0, y: 0, w: size.width, h: size.height })
        : [],
    [children, size],
  );

  return (
    <>
      {/* On a phone the map is pinned above the list, so it is sized against
          the screen rather than its own width: under a third of the height,
          which leaves the rows beneath it the other half. From the small
          breakpoint it has the width of the page and a height of its own, low
          enough that the first rows of the list are seen under it. The layout
          is measured in pixels, so any box is a correct map rather than a
          stretched one. */}
      <div
        ref={box}
        onMouseLeave={() => onHover(null)}
        className={cn(
          "relative w-full overflow-hidden rounded-lg",
          // One file is not a comparison: it gets a strip, and the list under
          // it gets the screen.
          children.length <= 1 && files.length === children.length
            ? "h-20"
            : "h-[30svh] sm:h-[22rem] xl:h-[27rem]",
        )}
      >
        {roots.length === 0 ? (
          <p className="text-muted-foreground absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-balance">
            {t("admin.storage.notScanned")}
          </p>
        ) : current === null && children.length === 0 ? (
          <p className="text-muted-foreground absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-balance">
            {t("admin.storage.offMap")}
          </p>
        ) : children.length === 0 ? (
          <p className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm">
            {t("admin.storage.leaf")}
          </p>
        ) : null}

        {placed.map((node, index) => (
          <Tile
            key={`${node.name}-${index}`}
            node={node}
            depth={0}
            hue={hueOf(roots, volume, path, node.name) ?? HUES[0]}
            locale={locale}
            highlighted={hovered === node.name}
            dimmed={hovered !== null && hovered !== node.name}
            onHover={onHover}
            onOpen={
              node.kind === "directory" ? () => onOpen(node.name) : undefined
            }
          />
        ))}
      </div>
    </>
  );
}

/**
 * One rectangle.
 *
 * A directory is a button, because it goes somewhere. A file is not: there is
 * nothing under it, and a control that does nothing when pressed is worse than
 * no control. Both answer to the pointer, though, since the row carrying the
 * same name lights up next to them.
 *
 * The children are drawn inside when there is room for them, inert, since the
 * tile itself is what takes the click.
 */
function Tile({
  node,
  depth,
  hue,
  locale,
  highlighted,
  dimmed,
  onHover,
  onOpen,
}: {
  node: Placed;
  depth: number;
  hue: string;
  locale: "en" | "fr";
  highlighted?: boolean;
  dimmed?: boolean;
  onHover?: (name: string | null) => void;
  onOpen?: () => void;
}) {
  const t = useTranslator();
  const isDirectory = node.kind === "directory";
  // The gap is taken out of the tile, so the areas stay in proportion.
  const w = Math.max(node.w - GAP, 0);
  const h = Math.max(node.h - GAP, 0);
  const showLabel = w >= LABEL_MIN_WIDTH && h >= LABEL_MIN_HEIGHT;
  const nestable =
    isDirectory &&
    w >= NEST_MIN_WIDTH &&
    h >= NEST_MIN_HEIGHT &&
    (node.children?.length ?? 0) > 0 &&
    depth < 1;

  const inner = nestable
    ? squarify(node.children ?? [], {
        x: 3,
        y: HEADER_HEIGHT,
        // The last gap is the tile's own margin, not one more between two.
        w: Math.max(w - 6 + GAP, 0),
        h: Math.max(h - HEADER_HEIGHT - 3 + GAP, 0),
      })
    : [];
  // What it holds is drawn under the name, so the name keeps to one line; a
  // tile with nothing drawn in it has its whole height to say what it is.
  const stacked = !nestable && h >= STACK_MIN_HEIGHT;

  const style = {
    left: node.x,
    top: node.y,
    width: w,
    height: h,
    // The tint carries depth: a child is the same hue, mixed further into the
    // surface, so nesting reads without a second colour scale.
    backgroundColor: `color-mix(in oklab, ${hue} ${nestable ? 20 : 34}%, var(--card))`,
  };

  const content = (
    <>
      {showLabel ? (
        <span
          className={cn(
            "text-foreground pointer-events-none absolute inset-x-2 top-1 flex text-xs leading-tight",
            stacked ? "top-1.5 flex-col gap-0.5" : "items-baseline gap-2",
          )}
        >
          <span
            className={cn(
              "font-medium",
              stacked && h >= STACK_MIN_HEIGHT + 16
                ? "line-clamp-2 break-words"
                : "truncate",
            )}
          >
            {node.name}
          </span>
          {w >= (stacked ? STACK_SIZE_MIN_WIDTH : INLINE_SIZE_MIN_WIDTH) ? (
            <span
              className={cn(
                "shrink-0 whitespace-nowrap opacity-75 tabular-nums",
                !stacked && "ml-auto",
              )}
            >
              {formatBytes(node.bytes, locale)}
            </span>
          ) : null}
        </span>
      ) : null}

      {inner.map((child, index) => (
        <Tile
          key={`${child.name}-${index}`}
          node={child}
          depth={depth + 1}
          hue={hue}
          locale={locale}
        />
      ))}
    </>
  );

  const className = cn(
    "absolute overflow-hidden rounded-[4px] transition-[filter,opacity] duration-150",
    highlighted &&
      "ring-foreground/70 z-10 ring-2 ring-inset dark:brightness-125",
    dimmed && "opacity-60",
  );

  const pointer = onHover
    ? {
        // A finger has no hover, and the one a browser makes up for it would
        // stay lit after the tap.
        onPointerEnter: (event: PointerEvent) => {
          if (event.pointerType === "mouse") onHover(node.name);
        },
        onFocus: () => onHover(node.name),
        onBlur: () => onHover(null),
      }
    : {};

  // A tile too small for a name carried one in a `title` alone, which a screen
  // reader announces at best inconsistently. The name and the size are the
  // accessible name of the tile itself, whether it is drawn or not.
  const label = t("admin.storage.tile", {
    name: node.name,
    size: formatBytes(node.bytes, locale),
  });

  if (!isDirectory || !onOpen)
    return (
      <div
        role="img"
        className={className}
        style={style}
        title={label}
        aria-label={label}
        {...pointer}
      >
        {content}
      </div>
    );

  return (
    <button
      type="button"
      onClick={onOpen}
      title={label}
      aria-label={label}
      className={cn(
        className,
        "focus-visible:ring-ring/50 cursor-pointer text-left outline-none hover:brightness-105 focus-visible:ring-3 dark:hover:brightness-125",
      )}
      style={style}
      {...pointer}
    >
      {content}
    </button>
  );
}

/** The reserved chart hues, each with its own step for the night. */
const HUES = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
/** Past the fifth nothing is left to tell apart, and a hue used twice lies. */
const NO_HUE = "var(--muted-foreground)";

/**
 * The colour of what stands at a place on the disk.
 *
 * A hue names a volume when there are several, and a library when there is one
 * volume and its colour would say nothing. It follows the name and never the
 * size, so a deletion that changes who is biggest repaints nothing.
 */
export function hueOf(
  roots: StorageNode[],
  volume: string | null,
  path: string[],
  name: string,
): string | null {
  const [named, among] =
    roots.length > 1
      ? [volume ?? name, roots]
      : volume === null
        ? [name, roots]
        : [path[0] ?? name, roots[0]?.children ?? []];
  const index = among
    .map((node) => node.name)
    .sort((a, b) => a.localeCompare(b))
    .indexOf(named);
  return index < 0 ? null : (HUES[index] ?? NO_HUE);
}

/**
 * Squarified treemap, after Bruls, Huizing and van Wijk.
 *
 * Entries are packed into rows along the short side of what is left, a row
 * being closed as soon as adding one more would make its rectangles worse in
 * aspect ratio than they already are. The result is tiles you can read and
 * point at, instead of the long slivers a naive slice-and-dice produces.
 */
function squarify(nodes: StorageNode[], rect: Rect): Placed[] {
  const total = nodes.reduce((sum, node) => sum + node.bytes, 0);
  if (total <= 0 || rect.w <= 0 || rect.h <= 0) return [];

  const scale = (rect.w * rect.h) / total;
  const queue = [...nodes].sort((a, b) => b.bytes - a.bytes);
  const placed: Placed[] = [];
  let free = { ...rect };
  let index = 0;

  while (index < queue.length && free.w > 0.5 && free.h > 0.5) {
    const short = Math.min(free.w, free.h);
    const row: StorageNode[] = [];
    let rowArea = 0;
    let best = Infinity;

    while (index < queue.length) {
      const area = queue[index].bytes * scale;
      const ratio = worstRatio(
        [...row.map((n) => n.bytes * scale), area],
        short,
      );
      if (row.length === 0 || ratio <= best) {
        row.push(queue[index]);
        rowArea += area;
        best = ratio;
        index += 1;
      } else break;
    }

    const thickness = rowArea / short;
    let offset = 0;
    const horizontal = free.w >= free.h;

    for (const node of row) {
      const length = rowArea > 0 ? ((node.bytes * scale) / rowArea) * short : 0;
      placed.push({
        ...node,
        x: horizontal ? free.x : free.x + offset,
        y: horizontal ? free.y + offset : free.y,
        w: horizontal ? thickness : length,
        h: horizontal ? length : thickness,
      });
      offset += length;
    }

    free = horizontal
      ? { x: free.x + thickness, y: free.y, w: free.w - thickness, h: free.h }
      : { x: free.x, y: free.y + thickness, w: free.w, h: free.h - thickness };
  }

  return placed;
}

/** The worst aspect ratio a row would have, which is what decides to close it. */
function worstRatio(areas: number[], short: number) {
  const sum = areas.reduce((total, area) => total + area, 0);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  if (sum <= 0 || min <= 0 || short <= 0) return Infinity;
  const sum2 = sum * sum;
  const short2 = short * short;
  return Math.max((short2 * max) / sum2, sum2 / (short2 * min));
}
