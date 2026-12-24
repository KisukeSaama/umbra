import { useRouter } from "@/client/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronUpIcon,
  DiskIcon,
  FileIcon,
  FolderIcon,
  PlayIcon,
  SpinnerIcon,
  TrashIcon,
} from "@/components/icons";
import { EpisortLink } from "@/components/admin/episort-link";
import { DeleteDialog } from "@/components/admin/storage/delete-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StorageEntry, StorageListing } from "@/lib/domain/storage-files";
import { MIN_DELETE_DEPTH } from "@/lib/domain/storage-rules";
import { formatBytes, formatDate, formatDateTime } from "@/lib/format";
import { translateError } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The disk, one folder at a time.
 *
 * The map answers "what takes the room"; this answers "then take it back".
 * It lists what the server lists, live, because a measurement is a moment ago
 * and a moment ago is not something to delete from.
 *
 * Where it looks is not its own: the address comes from the browser around it
 * and every move is announced back, so the map stands in the same folder and
 * a rectangle and a row always name the same thing. Above the volumes there is
 * one more floor, the volumes themselves, listed here from the measurement
 * rather than from the disk since there is no directory above a root.
 *
 * Everyone on the staff can look and can play a video. Only the administrator
 * sees a checkbox, and what is ticked is never deleted without a dialog that
 * says how much it weighs, names every entry, and reminds that a folder goes
 * with everything in it. The weight is asked when the dialog opens, because
 * measuring a folder is a walk and a walk on every click would be the page
 * measuring the disk for a living.
 */

export type ExplorerVolume = {
  label: string;
  usedBytes: number;
  totalBytes: number;
};

/** No tick at all, one object, so a fresh set is not made on every render. */
const NOTHING: ReadonlySet<string> = new Set<string>();

/** One line, whether it comes from the disk or from the list of volumes. */
type Row = {
  name: string;
  kind: "directory" | "file";
  bytes: number | null;
  /** The size is the last measurement's, not a figure read just now. */
  measured: boolean;
  modifiedAt: string | null;
  entry: StorageEntry | null;
};

type SortBy = "name" | "size" | "modified";

/** The listing arrives by name, folders first, so that order needs no rule. */
const SORTS = {
  size: (a: Row, b: Row) => (b.bytes ?? -1) - (a.bytes ?? -1),
  modified: (a: Row, b: Row) =>
    (b.modifiedAt ?? "").localeCompare(a.modifiedAt ?? ""),
} as const;

export function FileExplorer({
  volumes,
  volume,
  path,
  sizes,
  parent,
  onNavigate,
  onListing,
  canDelete,
  hovered,
  onHover,
  version: outside,
  hueOf,
}: {
  volumes: ExplorerVolume[];
  /** Null is the floor above the volumes, where they are the entries. */
  volume: string | null;
  path: string[];
  /**
   * What the last walk found under each name here, for the folders the
   * listing cannot size: a directory is only weighed by walking it, and a
   * walk per row would be the page measuring the disk for a living.
   */
  sizes: ReadonlyMap<string, number>;
  /** Where the way out leads, or null on the topmost floor. */
  parent: { volume: string | null; path: string[] } | null;
  onNavigate: (next: { volume: string | null; path: string[] }) => void;
  /**
   * What was just read here, handed up. The measurement holds directories
   * alone, so the map next door draws its files from this listing rather than
   * asking the server for the same folder a second time.
   */
  onListing?: (listing: StorageListing | null) => void;
  canDelete: boolean;
  hovered: string | null;
  onHover: (name: string | null) => void;
  /** Changes when something else deleted from the disk: read it again. */
  version: number;
  /** The colour a row has on the map, where the rows are told apart by one. */
  hueOf?: (name: string) => string | undefined;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();

  const [listing, setListing] = useState<StorageListing | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [playing, setPlaying] = useState<StorageEntry | null>(null);

  // The address as one value, so what follows the explorer around follows the
  // place rather than the identity of the array it was handed.
  const address = `${volume ?? ""}/${path.join("/")}`;

  // Ticks are kept with the folder they were made in, so moving empties the
  // selection by arithmetic instead of by an effect chasing the address:
  // nothing ticked there can mean anything here.
  const [ticked, setTicked] = useState<{ at: string; names: Set<string> }>(
    () => ({ at: address, names: new Set() }),
  );
  const selected = ticked.at === address ? ticked.names : NOTHING;

  const clearSelection = useCallback(
    () => setTicked({ at: address, names: new Set() }),
    [address],
  );

  // Bumped after a deletion, so the same place is read again.
  const [version, setVersion] = useState(0);
  // The place that could not be read, so nothing waits there for ever.
  const [refused, setRefused] = useState<{
    at: typeof address;
    why: string;
  } | null>(null);

  useEffect(() => {
    if (volume === null) {
      onListing?.(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const query = new URLSearchParams({ volume });
        for (const name of path) query.append("path", name);
        const response = await fetch(`/api/admin/storage/files?${query}`);
        const body = await response.json();
        if (cancelled) return;
        if (!response.ok) throw new Error(translateError(t, body.messageKey));
        setListing(body as StorageListing);
        onListing?.(body as StorageListing);
      } catch (error) {
        if (cancelled) return;
        const why =
          error instanceof Error ? error.message : translateError(t, undefined);
        // A folder that cannot be listed is left, not stared at. The root has
        // nowhere to go back to, and says so in the place of its files.
        if (path.length > 0) {
          toast.error(why);
          onNavigate({ volume, path: path.slice(0, -1) });
        } else setRefused({ at: address, why });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address, volume, path, t, onNavigate, onListing, version, outside]);

  // The listing says where it was read; while that is not where the page is,
  // the page is on its way there. No flag to keep in step with the fetch.
  const stale =
    listing === null ||
    listing.volume !== volume ||
    listing.path.length !== path.length ||
    listing.path.some((name, index) => name !== path[index]);
  const loading = volume !== null && stale && refused?.at !== address;

  const rows: Row[] = useMemo(() => {
    if (volume === null)
      return volumes.map((entry) => ({
        name: entry.label,
        kind: "directory" as const,
        bytes: entry.usedBytes,
        measured: false,
        modifiedAt: null,
        entry: null,
      }));
    if (stale) return [];
    return (listing?.entries ?? []).map((entry) => ({
      name: entry.name,
      kind: entry.kind,
      // A folder has no size in a listing, so the map lends it the one it
      // draws. Nothing was measured for it when the walk folded it away or
      // stopped above it, and then the column stays empty rather than lying.
      bytes: entry.bytes ?? sizes.get(entry.name) ?? null,
      measured: entry.bytes === null && sizes.has(entry.name),
      modifiedAt: entry.modifiedAt,
      entry,
    }));
  }, [volume, volumes, listing, stale, sizes]);

  // Heaviest first, as the map draws them; the other two are one press away
  // and hold while moving from folder to folder.
  const [sort, setSort] = useState<SortBy>("size");
  const sorted = useMemo(
    () => (sort === "name" ? rows : [...rows].sort(SORTS[sort])),
    [rows, sort],
  );
  const heaviest = rows.reduce(
    (most, row) => Math.max(most, row.bytes ?? 0),
    0,
  );

  const allSelected = rows.length > 0 && selected.size === rows.length;
  // The libraries at the root are not deletable, so they are not tickable:
  // a checkbox that leads to a refusal is a checkbox that lies.
  const selectable =
    canDelete && volume !== null && path.length >= MIN_DELETE_DEPTH;

  function open(name: string) {
    if (volume === null) onNavigate({ volume: name, path: [] });
    else onNavigate({ volume, path: [...path, name] });
  }

  function toggle(name: string) {
    const names = new Set(selected);
    if (names.has(name)) names.delete(name);
    else names.add(name);
    setTicked({ at: address, names });
  }

  function toggleAll() {
    setTicked({
      at: address,
      names: allSelected ? new Set() : new Set(rows.map((row) => row.name)),
    });
  }

  const doomed = useMemo(
    () => [...selected].map((name) => ({ volume: volume ?? "", path, name })),
    [volume, path, selected],
  );
  // Stable, because the dialog weighs the selection once per opening and a
  // handler recreated on every render would have it weigh on every render.
  const closeConfirm = useCallback(() => setConfirming(false), []);

  const selectedBytes = rows
    .filter((row) => selected.has(row.name) && row.bytes !== null)
    .reduce((total, row) => total + (row.bytes ?? 0), 0);
  const selectedFolders = rows.filter(
    (row) => selected.has(row.name) && row.kind === "directory",
  ).length;

  const heading = (by: SortBy, label: string) => (
    <button
      type="button"
      aria-pressed={sort === by}
      onClick={() => setSort(by)}
      className="hover:text-foreground aria-pressed:text-foreground focus-visible:ring-ring inline-flex min-h-6 items-center gap-1 rounded-sm outline-none focus-visible:ring-3 pointer-coarse:min-h-10"
    >
      {label}
      {sort === by ? (
        by === "name" ? (
          <ArrowUpIcon className="size-3" />
        ) : (
          <ArrowDownIcon className="size-3" />
        )
      ) : null}
    </button>
  );

  return (
    <div className="space-y-3" onMouseLeave={() => onHover(null)}>
      <table className="border-border/70 w-full border-b text-sm">
        <thead className="text-muted-foreground border-border/70 bg-background/85 backdrop-blur-xl sticky top-[calc(var(--umbra-sticky-top)+var(--umbra-map,0px))] z-10 border-b text-xs shadow-[0_1px_0_var(--border)] sm:top-[calc(var(--umbra-sticky-top)+3.25rem)]">
          <tr className="[&>th]:py-2 [&>th]:font-medium [&>th]:whitespace-nowrap">
            {selectable ? (
              <th className="w-px px-2">
                <input
                  type="checkbox"
                  className="accent-primary size-4 align-middle"
                  checked={allSelected}
                  disabled={rows.length === 0}
                  onChange={toggleAll}
                  aria-label={t("admin.storage.selectAll")}
                />
              </th>
            ) : null}
            <th className="w-full px-2 text-left" scope="col">
              {heading("name", t("admin.storage.name"))}
            </th>
            <th className="px-2 text-right" scope="col">
              {heading("size", t("admin.storage.size"))}
            </th>
            <th className="hidden px-2 text-right md:table-cell" scope="col">
              {volume === null
                ? null
                : heading("modified", t("admin.storage.modified"))}
            </th>
            <td className="w-px px-1" />
          </tr>
        </thead>
        <tbody className="divide-border/60 divide-y">
          {/* The way out, where a file manager has always put it: the first
              line of the folder, before anything the folder holds. */}
          {parent ? (
            <tr>
              {selectable ? <td /> : null}
              <td className="p-0" colSpan={4}>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground hover:bg-muted/40 focus-visible:ring-ring flex w-full items-center gap-2 px-2 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-inset pointer-coarse:min-h-11"
                  onClick={() => onNavigate(parent)}
                >
                  <ChevronUpIcon className="size-4 shrink-0" />
                  {t("admin.storage.up")}
                </button>
              </td>
            </tr>
          ) : null}

          {loading && listing === null ? (
            <tr>
              <td
                colSpan={5}
                className="text-muted-foreground px-2 py-6 text-center"
              >
                <SpinnerIcon className="inline" />
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                className="text-muted-foreground px-2 py-6 text-center"
              >
                {loading ? (
                  <SpinnerIcon className="inline" />
                ) : stale && refused?.at === address ? (
                  refused.why
                ) : (
                  t("admin.storage.emptyDir")
                )}
              </td>
            </tr>
          ) : (
            sorted.map((row) => {
              const isSelected = selected.has(row.name);
              const hue = hueOf?.(row.name);
              const Glyph =
                row.kind === "file"
                  ? FileIcon
                  : volume === null
                    ? DiskIcon
                    : FolderIcon;
              const name = (
                <>
                  {hue ? (
                    <span
                      className="size-3 shrink-0 rounded-[3px]"
                      style={{ backgroundColor: hue }}
                    />
                  ) : (
                    <Glyph className="text-muted-foreground size-4 shrink-0" />
                  )}
                  <span className="truncate">{row.name}</span>
                </>
              );
              return (
                <tr
                  key={row.name}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") onHover(row.name);
                  }}
                  className={cn(
                    "transition-colors",
                    hovered === row.name && "bg-foreground/5",
                    isSelected && "bg-primary/8 night:bg-foreground/8",
                  )}
                >
                  {selectable ? (
                    <td className="p-0">
                      <label className="flex cursor-pointer items-center justify-center px-2 py-2.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
                        <input
                          type="checkbox"
                          className="accent-primary size-4"
                          checked={isSelected}
                          onChange={() => toggle(row.name)}
                          aria-label={t("admin.storage.select", {
                            name: row.name,
                          })}
                        />
                      </label>
                    </td>
                  ) : null}
                  <td className="max-w-0 p-0" title={row.name}>
                    {row.kind === "directory" ? (
                      <button
                        type="button"
                        className="focus-visible:ring-ring flex w-full min-w-0 items-center gap-2.5 px-2 py-2 text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-inset pointer-coarse:min-h-11"
                        onClick={() => open(row.name)}
                        onFocus={() => onHover(row.name)}
                        onBlur={() => onHover(null)}
                        aria-label={t("admin.storage.open", {
                          name: row.name,
                        })}
                      >
                        {name}
                      </button>
                    ) : (
                      <span className="flex min-w-0 items-center gap-2.5 px-2 py-2">
                        {name}
                      </span>
                    )}
                  </td>
                  <td
                    className="px-2 py-2 whitespace-nowrap tabular-nums"
                    title={
                      row.measured ? t("admin.storage.measuredSize") : undefined
                    }
                  >
                    <span className="flex items-center justify-end gap-3">
                      <span className="bg-foreground/8 hidden h-1.5 w-40 overflow-hidden rounded-full lg:block xl:w-56">
                        <span
                          className="bg-foreground/45 block h-full rounded-full"
                          style={{
                            width: `${((row.bytes ?? 0) / (heaviest || 1)) * 100}%`,
                          }}
                        />
                      </span>
                      <span className="min-w-16 text-right">
                        {row.bytes === null
                          ? null
                          : formatBytes(row.bytes, locale)}
                      </span>
                    </span>
                  </td>
                  <td className="text-muted-foreground hidden py-2 pr-2 pl-6 text-right whitespace-nowrap tabular-nums md:table-cell">
                    {row.modifiedAt === null ? null : (
                      <span
                        title={formatDateTime(new Date(row.modifiedAt), locale)}
                      >
                        {formatDate(new Date(row.modifiedAt), locale)}
                      </span>
                    )}
                  </td>
                  <td className="px-1 text-right">
                    {row.entry?.playable ? (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setPlaying(row.entry)}
                        aria-label={t("admin.storage.play", {
                          name: row.name,
                        })}
                      >
                        <PlayIcon />
                      </Button>
                    ) : null}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {selectable && selected.size > 0 ? (
        <div className="bg-card/95 ring-foreground/10 pointer-coarse:[&_button]:h-11 sticky bottom-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl p-2 pl-4 text-sm shadow-lg ring-1 backdrop-blur">
          {selectedBytes > 0 ? (
            <span className="umbra-figure umbra-figure-3">
              {formatBytes(selectedBytes, locale)}
            </span>
          ) : null}
          <span className="tabular-nums">
            {t("admin.storage.selected", { count: selected.size })}
          </span>
          <span className="ml-auto flex items-center gap-2">
            {volume !== null ? (
              <EpisortLink
                target={{
                  volume,
                  path,
                  // Folders in the selection are left to the folder link: a
                  // scan takes files, and Episort lists what it was given.
                  files: rows
                    .filter(
                      (row) => selected.has(row.name) && row.kind === "file",
                    )
                    .map((row) => row.name),
                }}
                title={t("admin.storage.openInEpisort.selection")}
              />
            ) : null}
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              {t("admin.storage.clearSelection")}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setConfirming(true)}
            >
              <TrashIcon />
              {t("common.delete")}
            </Button>
          </span>
        </div>
      ) : null}

      {selectable && confirming ? (
        <DeleteDialog
          items={doomed}
          folders={selectedFolders > 0}
          heading={t("admin.storage.deleteTitle", { count: doomed.length })}
          onClose={closeConfirm}
          onDeleted={() => {
            setConfirming(false);
            clearSelection();
            setVersion((previous) => previous + 1);
            // The figures above read from a snapshot the deletion just wrote.
            router.refresh();
          }}
        />
      ) : null}

      <PlayerDialog
        entry={playing}
        volume={volume ?? ""}
        path={path}
        onClose={() => setPlaying(null)}
      />
    </div>
  );
}

/**
 * One video, in place.
 *
 * The file is streamed as it is; the browser says whether it can decode it,
 * and when it cannot the message says where it can be watched instead.
 */
function PlayerDialog({
  entry,
  volume,
  path,
  onClose,
}: {
  entry: StorageEntry | null;
  volume: string;
  path: string[];
  onClose: () => void;
}) {
  const t = useTranslator();
  const [failed, setFailed] = useState(false);

  const src = useMemo(() => {
    if (!entry) return null;
    const query = new URLSearchParams({ volume, name: entry.name });
    for (const name of path) query.append("path", name);
    return `/api/admin/storage/files/stream?${query}`;
  }, [entry, volume, path]);

  return (
    <Dialog
      open={entry !== null}
      onOpenChange={(next) => {
        if (next) return;
        setFailed(false);
        onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{entry?.name}</DialogTitle>
          <DialogDescription>
            {failed
              ? t("admin.storage.playerFailed")
              : t("admin.storage.playerHint")}
          </DialogDescription>
        </DialogHeader>
        {src ? (
          <video
            key={src}
            src={src}
            controls
            autoPlay
            preload="metadata"
            className="bg-background aspect-video w-full rounded-md"
            onError={() => setFailed(true)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
