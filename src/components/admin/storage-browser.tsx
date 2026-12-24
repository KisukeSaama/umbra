import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  FileExplorer,
  type ExplorerVolume,
} from "@/components/admin/file-explorer";
import {
  StorageTreemap,
  hueOf,
  nodeAt,
} from "@/components/admin/storage-treemap";
import { EpisortLink } from "@/components/admin/episort-link";
import { StorageSearch } from "@/components/admin/storage-search";
import type { SearchSiteView } from "@/lib/search-sites";
import { ChevronRightIcon } from "@/components/icons";
import type { StorageNode } from "@/lib/db/schema";
import type { StorageListing } from "@/lib/domain/storage-files";
import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The disk, seen twice at once.
 *
 * The map and the list answer the same question in two languages, and apart
 * they make the reader carry the translation: find the fat folder in the picture, then
 * find it again in the table before deleting anything. So they are given one
 * address. Opening a rectangle moves the list; opening a row moves the map;
 * pointing at either lights up the other. There is one trail, above both, and
 * it is the only way up.
 *
 * The address is a volume label and the names below it, which is what the
 * server takes. Above the volumes sits one more floor, where the volumes are
 * the entries, so the whole disk still has a picture of its own.
 *
 * The map takes the whole width and the list follows it: side by side each
 * got half a page, the tiles lost their names and the file names their ends.
 * Moving brings the top of both back in view. On a phone the map stays pinned
 * under the section bar, and the names of the columns under it: it costs part of the screen, but the list is read
 * against the picture, and a map that scrolls away leaves the reader
 * translating from memory again.
 */

export type StorageAddress = { volume: string | null; path: string[] };

export function StorageBrowser({
  volumes,
  roots,
  canDelete,
  searchSites,
  address,
  onNavigate,
  version,
}: {
  volumes: ExplorerVolume[];
  /** The last measured tree, empty when nothing has been measured yet. */
  roots: StorageNode[];
  canDelete: boolean;
  searchSites: SearchSiteView[];
  address: StorageAddress;
  onNavigate: (next: StorageAddress) => void;
  /** Changes when the disk changed behind the list's back. */
  version: number;
}) {
  const t = useTranslator();
  const locale = useLocale();

  const single = volumes.length === 1;
  const [hovered, setHovered] = useState<string | null>(null);
  // What the explorer just read, so the map can draw the files of this very
  // folder without asking the server for the same directory twice.
  const [listing, setListing] = useState<StorageListing | null>(null);

  const { volume, path } = address;
  const container = useRef<HTMLDivElement>(null);

  const go = useCallback(
    (next: StorageAddress) => {
      onNavigate(next);
      setHovered(null);
    },
    [onNavigate],
  );

  // Moving into a folder starts a new list at its top, so the reader is taken
  // back to the top of it rather than left in the middle of a page that has
  // just been replaced under them.
  const trail = `${volume ?? ""} ${path.join(" ")}`;
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    if (element.getBoundingClientRect().top < 0)
      element.scrollIntoView({ block: "start" });
  }, [trail]);

  const measured = nodeAt(roots, volume, path);
  const current = volumes.find((entry) => entry.label === volume);

  // The listing is only lent to the map while it stands in the same folder:
  // between two addresses it is still the old one, and the old one belongs to
  // a picture that is no longer being drawn.
  const files = useMemo(() => {
    if (
      listing === null ||
      listing.volume !== volume ||
      listing.path.length !== path.length ||
      listing.path.some((name, index) => name !== path[index])
    )
      return [];
    return listing.entries
      .filter((entry) => entry.kind === "file")
      .map((entry) => ({
        name: entry.name,
        bytes: entry.bytes ?? 0,
        kind: "file" as const,
      }));
  }, [listing, volume, path]);

  // A listing has no size for a folder, since sizing one means walking it. The
  // map has just walked them all, so it lends the list its figures.
  const sizes = useMemo(() => {
    const found = new Map<string, number>();
    for (const child of measured?.children ?? [])
      if (child.kind === "directory") found.set(child.name, child.bytes);
    return found;
  }, [measured]);

  // How much of the screen the trail and the map keep, for the names of the
  // columns that pin under them: it depends on the screen and the text size.
  const pinned = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = pinned.current;
    if (!element) return;
    const size = new ResizeObserver(() =>
      container.current?.style.setProperty(
        "--umbra-map",
        `${element.offsetHeight}px`,
      ),
    );
    size.observe(element);
    return () => size.disconnect();
  }, []);

  // The way out of the current folder, which is the trail read backwards.
  const parent: StorageAddress | null =
    volume === null
      ? null
      : path.length > 0
        ? { volume, path: path.slice(0, -1) }
        : !single
          ? { volume: null, path: [] }
          : null;

  const crumbs: { label: string; to: StorageAddress }[] = [
    ...(!single
      ? [
          {
            label: t("admin.storage.everything"),
            to: { volume: null, path: [] },
          },
        ]
      : []),
    ...(volume === null
      ? []
      : [{ label: volume, to: { volume, path: [] } as StorageAddress }]),
    ...path.map((name, index) => ({
      label: name,
      to: { volume, path: path.slice(0, index + 1) },
    })),
  ];

  // The colour of a library, or of a volume when there are several, carried
  // from its tile to its row and to its name in the trail.
  const hue = (name: string) => hueOf(roots, volume, path, name) ?? undefined;
  const coloured = volume === null || (single && path.length === 0);

  return (
    <div
      ref={container}
      className="scroll-mt-[calc(var(--umbra-sticky-top)+1rem)]"
    >
      {/* On a phone the map stays with the list. Where the map is too tall for
          that, only the trail does, 3.25rem of it. Either way the names of
          the columns pin under it: see `FileExplorer`. */}
      <div
        ref={pinned}
        className="bg-background/85 backdrop-blur-xl sticky top-(--umbra-sticky-top) z-20 pt-1 pb-2 sm:contents"
      >
        <div className="sm:max-lg:bg-background/85 sm:backdrop-blur-xl mb-2 flex min-h-9 items-center gap-3 sm:sticky sm:top-(--umbra-sticky-top) sm:z-20 sm:mb-0 sm:h-13">
          <nav
            aria-label={t("admin.storage.trail")}
            className="flex min-w-0 flex-1 items-center gap-x-0.5 text-sm"
          >
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <span
                  key={index}
                  className={cn(
                    "flex min-w-0 items-center",
                    !last && "min-w-14 shrink-[4]",
                  )}
                >
                  {index > 0 ? (
                    <ChevronRightIcon className="text-muted-foreground size-3 shrink-0" />
                  ) : null}
                  <button
                    type="button"
                    onClick={() => go(crumb.to)}
                    disabled={last}
                    aria-current={last ? "location" : undefined}
                    className={cn(
                      "focus-visible:ring-ring max-w-[10rem] truncate rounded-md px-1.5 py-1 transition-colors outline-none focus-visible:ring-3 sm:max-w-[24rem] pointer-coarse:py-2",
                      last
                        ? "text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {crumb.label}
                  </button>
                </span>
              );
            })}
          </nav>
          <span className="umbra-figure umbra-figure-3 shrink-0 whitespace-nowrap">
            {measured
              ? formatBytes(measured.bytes, locale)
              : current
                ? formatBytes(current.usedBytes, locale)
                : null}
          </span>
        </div>

        <div className="sm:mb-3">
          <StorageTreemap
            roots={roots}
            volume={volume}
            path={path}
            files={files}
            onOpen={(name) =>
              go(
                volume === null
                  ? { volume: name, path: [] }
                  : { volume, path: [...path, name] },
              )
            }
            hovered={hovered}
            onHover={setHovered}
          />
        </div>
      </div>

      {volume !== null && path.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <StorageSearch
            key={JSON.stringify([volume, path])}
            path={path}
            sites={searchSites}
          />
          <EpisortLink
            target={{ volume, path }}
            title={t("admin.storage.openInEpisort.hint")}
            className="ml-auto"
          />
        </div>
      ) : null}

      <FileExplorer
        volumes={volumes}
        volume={volume}
        path={path}
        sizes={sizes}
        parent={parent}
        onNavigate={go}
        onListing={setListing}
        canDelete={canDelete}
        hovered={hovered}
        onHover={setHovered}
        version={version}
        hueOf={coloured ? hue : undefined}
      />
    </div>
  );
}
