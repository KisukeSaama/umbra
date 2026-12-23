"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ago } from "@/components/admin/storage/age";
import {
  DeleteDialog,
  type Doomed,
} from "@/components/admin/storage/delete-dialog";
import { FilterButton, Filters, TOOL } from "@/components/admin/filters";
import { AdminHeading } from "@/components/admin/heading";
import { PinnedBar } from "@/components/admin/pinned-bar";
import { SELECTION_BAR } from "@/components/admin/queue-selection";
import {
  MENU_ITEM,
  MoreTrigger,
  ROW_BUTTON,
} from "@/components/admin/row-actions";
import { WaitingList } from "@/components/admin/waiting-list";
import { request, requestError } from "@/components/client-api";
import {
  ExternalLinkIcon,
  FolderIcon,
  PlayIcon as MovieIcon,
  SeriesIcon,
  SpinnerIcon,
  TrashIcon,
} from "@/components/icons";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type {
  StorageTitle,
  StorageTitles,
  StorageTitlesQuery,
} from "@/lib/domain/storage-reclaim";
import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";
import { storageSearchTitle } from "@/lib/storage-search";
import { cn } from "@/lib/utils";

/** A screenful to decide on, and as many again on each press. */
export const TITLES_PAGE = 12;

const FIRST_VIEW: StorageTitlesQuery = {
  order: "heaviest",
  kind: "all",
  limit: TITLES_PAGE,
};

const idOf = (title: Pick<StorageTitle, "volume" | "path" | "name">) =>
  JSON.stringify([title.volume, title.path, title.name]);

/**
 * Where room can be taken back.
 *
 * One line per title: what it weighs against the heaviest, since when it has
 * been there, and who asked for it, which is what deleting it costs. Ticking is
 * free and adds up, so the room gained is read before anything is decided, and
 * the ticks survive a change of order: a selection is put together from the
 * heavy ones and from the old ones alike.
 */
export function TitleRanking({
  initial,
  availableBytes,
  canDelete,
  searchSites,
  onOpen,
  onDeleted,
}: {
  initial: StorageTitles;
  availableBytes: number;
  canDelete: boolean;
  searchSites: SearchSiteView[];
  /** Shows the folder in the explorer below. */
  onOpen: (title: StorageTitle) => void;
  onDeleted: (gone: Doomed[]) => void;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const [view, setView] = useState(FIRST_VIEW);
  const [fetched, setFetched] = useState<{
    for: StorageTitlesQuery;
    since: StorageTitles;
    page: StorageTitles;
  } | null>(null);
  const [ticked, setTicked] = useState<ReadonlyMap<string, StorageTitle>>(
    () => new Map(),
  );
  const [deleting, setDeleting] = useState<StorageTitle[] | null>(null);

  // The page came with the first view. Any other is fetched, and fetched again
  // when the page itself is refreshed, which is what follows a deletion.
  const first = view === FIRST_VIEW;
  useEffect(() => {
    if (view === FIRST_VIEW) return;
    let cancelled = false;
    const query = new URLSearchParams({
      order: view.order,
      kind: view.kind,
      limit: String(view.limit),
    });
    request<StorageTitles>(`/api/admin/storage/titles?${query}`).then(
      (page) => {
        if (!cancelled) setFetched({ for: view, since: initial, page });
      },
      (error: unknown) => {
        if (cancelled) return;
        toast.error(requestError(t, error));
        setView(FIRST_VIEW);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [view, initial, t]);

  const page = first ? initial : (fetched?.page ?? initial);
  const loading =
    !first && (fetched?.for !== view || fetched.since !== initial);

  const show = (change: Partial<StorageTitlesQuery>) =>
    setView((current) => {
      const next = { limit: TITLES_PAGE, ...pick(current), ...change };
      return next.order === FIRST_VIEW.order &&
        next.kind === FIRST_VIEW.kind &&
        next.limit === FIRST_VIEW.limit
        ? FIRST_VIEW
        : next;
    });

  function toggle(title: StorageTitle) {
    const id = idOf(title);
    setTicked((current) => {
      const next = new Map(current);
      if (!next.delete(id)) next.set(id, title);
      return next;
    });
  }

  const closeDialog = useCallback(() => setDeleting(null), []);
  const doomed = useMemo(
    () =>
      (deleting ?? []).map((title) => ({
        volume: title.volume,
        path: title.path,
        name: title.name,
        label: `${title.title} · ${formatBytes(title.bytes, locale)}`,
        note:
          title.requestedBy.length > 0
            ? `${t("admin.storage.askedBy")} ${title.requestedBy.join(", ")}`
            : undefined,
      })),
    [deleting, locale, t],
  );

  const tickedBytes = [...ticked.values()].reduce(
    (total, title) => total + title.bytes,
    0,
  );
  const more = page.total - page.titles.length;

  return (
    <section>
      <AdminHeading title={t("admin.storage.reclaim")} />
      <PinnedBar
        showing={`${view.order} ${view.kind}`}
        className="mb-1 flex flex-wrap items-center gap-2 py-2 sm:justify-between"
      >
        <Filters role="group" label={t("admin.queue.order")}>
          {(["heaviest", "oldest", "unrequested"] as const).map((order) => (
            <FilterButton
              key={order}
              active={view.order === order}
              onClick={() => show({ order })}
            >
              {t(`admin.storage.order.${order}`)}
            </FilterButton>
          ))}
        </Filters>
        <Filters role="group" label={t("admin.storage.kind")}>
          {(["all", "movie", "tv"] as const).map((kind) => (
            <FilterButton
              key={kind}
              active={view.kind === kind}
              onClick={() => show({ kind })}
            >
              {t(`admin.storage.kind.${kind}`)}
            </FilterButton>
          ))}
        </Filters>
      </PinnedBar>

      {page.titles.length === 0 ? (
        <p className="text-muted-foreground border-border/70 border-y py-10 text-center text-sm">
          {t("admin.storage.noTitles")}
        </p>
      ) : (
        <ul
          aria-busy={loading}
          className={cn(
            "divide-border/70 border-border/70 divide-y border-y transition-opacity",
            loading && "opacity-50",
          )}
        >
          {page.titles.map((title) => {
            const id = idOf(title);
            return (
              <TitleRow
                key={id}
                title={title}
                share={title.bytes / (page.heaviestBytes || 1)}
                ticked={ticked.has(id)}
                canDelete={canDelete}
                searchSites={searchSites}
                onToggle={() => toggle(title)}
                onOpen={() => onOpen(title)}
                onDelete={() => setDeleting([title])}
              />
            );
          })}
        </ul>
      )}

      {more > 0 ? (
        <div className="mt-4 flex justify-center">
          <Button
            size="lg"
            variant="ghost"
            className={TOOL}
            disabled={loading}
            onClick={() => show({ limit: view.limit + TITLES_PAGE * 2 })}
          >
            {loading ? <SpinnerIcon /> : null}
            {t("admin.storage.more", { count: more })}
          </Button>
        </div>
      ) : null}

      {ticked.size > 0 ? (
        <div className={SELECTION_BAR}>
          <p
            aria-live="polite"
            className="mr-auto flex flex-wrap items-baseline gap-x-3 tabular-nums"
          >
            <span className="umbra-figure umbra-figure-3">
              {formatBytes(tickedBytes, locale)}
            </span>
            <span className="text-sm">
              {t("admin.storage.titles", { count: ticked.size })}
            </span>
            <span className="text-muted-foreground text-sm">
              {t("admin.storage.wouldBeFree", {
                bytes: formatBytes(availableBytes + tickedBytes, locale),
              })}
            </span>
          </p>
          <span className="flex items-center gap-2 max-sm:w-full max-sm:[&_button]:flex-1">
            <Button
              size="lg"
              variant="ghost"
              onClick={() => setTicked(new Map())}
            >
              {t("admin.storage.clearSelection")}
            </Button>
            {canDelete ? (
              <Button
                size="lg"
                variant="destructive"
                onClick={() => setDeleting([...ticked.values()])}
              >
                <TrashIcon />
                {t("common.delete")}
              </Button>
            ) : null}
          </span>
        </div>
      ) : null}

      {canDelete && deleting ? (
        <DeleteDialog
          items={doomed}
          folders
          heading={t("admin.storage.deleteTitles", { count: deleting.length })}
          onClose={closeDialog}
          onDeleted={(gone) => {
            setDeleting(null);
            setTicked((current) => {
              const next = new Map(current);
              for (const one of gone) next.delete(idOf(one));
              return next;
            });
            onDeleted(gone);
          }}
        />
      ) : null}
    </section>
  );
}

/** The order and the filter: a change of either starts from the top again. */
const pick = ({ order, kind }: StorageTitlesQuery) => ({ order, kind });

function TitleRow({
  title,
  share,
  ticked,
  canDelete,
  searchSites,
  onToggle,
  onOpen,
  onDelete,
}: {
  title: StorageTitle;
  share: number;
  ticked: boolean;
  canDelete: boolean;
  searchSites: SearchSiteView[];
  onToggle: () => void;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const t = useTranslator();
  const locale = useLocale();

  const facts = [
    title.year,
    title.seasons > 0
      ? t("admin.storage.seasons", { count: title.seasons })
      : null,
    title.episodes
      ? t("admin.storage.episodes", { count: title.episodes })
      : null,
    title.quality,
  ].filter(Boolean);

  // When it was asked for stands beside when it came: far apart, it is a wish
  // that waited; both long ago, it has had its time.
  const added = !title.known
    ? t("admin.storage.unknownTitle")
    : title.daysHere !== null
      ? t("admin.storage.added", { when: ago(title.daysHere, locale) })
      : null;
  const arrival =
    title.requestedDaysAgo !== null ? (
      <span title={added ?? undefined}>
        {ago(title.requestedDaysAgo, locale)}
      </span>
    ) : (
      added
    );

  const links = searchLinksFor(searchSites, {
    kind: title.kind,
    title: title.known
      ? title.title
      : storageSearchTitle([title.name]) || title.name,
    year: title.year,
  });

  return (
    <li
      className={cn(
        "relative grid grid-cols-[auto_2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 transition-colors sm:gap-x-4",
        "md:grid-cols-[auto_2.25rem_minmax(0,1fr)_7.5rem_11rem_auto] md:py-2 xl:grid-cols-[auto_2.25rem_minmax(0,1fr)_minmax(0,1.1fr)_15rem_auto] xl:gap-x-6",
        ticked && "bg-primary/5 night:bg-foreground/6",
      )}
    >
      <label className="flex cursor-pointer self-stretch pr-1 pl-2 max-md:row-span-3 max-md:items-start max-md:pt-4 md:items-center pointer-coarse:min-w-9">
        <input
          type="checkbox"
          className="accent-primary size-4"
          checked={ticked}
          onChange={onToggle}
          aria-label={t("admin.storage.select", { name: title.title })}
        />
      </label>

      {title.posterUrl ? (
        <Poster
          src={title.posterUrl}
          alt=""
          captioned
          sizes="2.75rem"
          className="rounded-md max-md:row-span-3 max-md:self-start"
        />
      ) : (
        <span className="bg-foreground/5 text-muted-foreground flex aspect-[2/3] items-center justify-center rounded-md max-md:row-span-3 max-md:self-start">
          {title.kind === "tv" ? (
            <SeriesIcon className="size-4" />
          ) : (
            <MovieIcon className="size-4" />
          )}
        </span>
      )}

      <div className="min-w-0">
        <button
          type="button"
          onClick={onOpen}
          title={title.name}
          className="focus-visible:ring-ring block max-w-full truncate rounded-sm text-left text-base font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3"
        >
          {title.title}
        </button>
        <p className="text-muted-foreground truncate text-xs tabular-nums">
          {facts.join(" · ")}
        </p>
      </div>

      <div className="max-md:order-1 max-md:col-span-2 max-md:col-start-3 max-md:flex max-md:items-center max-md:gap-3 max-md:pr-2 xl:flex xl:items-center xl:gap-3">
        <span className="umbra-figure umbra-figure-3 block w-20 shrink-0 whitespace-nowrap md:text-right max-xl:md:w-auto">
          {formatBytes(title.bytes, locale)}
        </span>
        <span className="bg-foreground/8 block h-1.5 flex-1 overflow-hidden rounded-full max-xl:md:mt-1.5">
          <span
            className="bg-foreground/55 block h-full min-w-1 rounded-full"
            style={{ width: `${share * 100}%` }}
          />
        </span>
      </div>

      <div className="min-w-0 max-md:order-2 max-md:col-span-2 max-md:col-start-3 text-sm">
        {title.requestedBy.length > 0 ? (
          <p>
            <WaitingList
              names={title.requestedBy}
              title={title.title}
              lead={`${t("admin.storage.askedBy")} `}
            />
          </p>
        ) : null}
        <p className="text-muted-foreground max-md:text-xs">{arrival}</p>
      </div>

      <div className="flex items-center gap-1 max-md:col-start-4 max-md:row-start-1">
        <Button
          size="sm"
          variant="ghost"
          className={cn(ROW_BUTTON, "hidden xl:inline-flex")}
          onClick={onOpen}
        >
          <FolderIcon />
          {t("admin.storage.folder")}
        </Button>
        <DropdownMenu>
          <MoreTrigger title={title.title} />
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem className={MENU_ITEM} onClick={onOpen}>
              <FolderIcon />
              {t("admin.storage.showFolder")}
            </DropdownMenuItem>
            {links.length > 0 ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>
                  {t("admin.storage.lighter")}
                </DropdownMenuLabel>
                {links.map((link) => (
                  <DropdownMenuItem
                    key={link.id}
                    className={MENU_ITEM}
                    render={
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                  >
                    <ExternalLinkIcon />
                    <span className="truncate">{link.name}</span>
                  </DropdownMenuItem>
                ))}
              </>
            ) : null}
            {canDelete ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className={MENU_ITEM}
                  variant="destructive"
                  onClick={onDelete}
                >
                  <TrashIcon />
                  {t("common.delete")}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}
