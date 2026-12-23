"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import {
  CheckIcon,
  CircleHalfIcon,
  CloseIcon,
  CompassIcon,
  SearchIcon,
  SpinnerIcon,
} from "@/components/icons";
import { Poster } from "@/components/poster";
import { LoadingRegion, TextLine } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { CatalogResult } from "@/lib/domain/catalog";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Where the palette is, for everything that wants to open it.
 *
 * There is one search dialog on a page and there has to be one: if the header
 * and the home hero each mounted their own, the shortcut would open two at
 * once and Escape close the top one only. What is open, and what is typed in
 * it, therefore lives beside the component rather than inside it, in a store
 * small enough to be read at a glance: a flag, a string, and the subscribers
 * React hands `useSyncExternalStore`.
 *
 * No context and no provider, because there is nothing to scope: a page has
 * exactly one palette, and a trigger anywhere on it means that one.
 */
type PaletteState = { open: boolean; query: string };

const CLOSED: PaletteState = { open: false, query: "" };

let paletteState: PaletteState = CLOSED;
const subscribers = new Set<() => void>();

function publish(next: PaletteState) {
  paletteState = next;
  for (const notify of subscribers) notify();
}

function subscribe(notify: () => void): () => void {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

/** Opens the palette, on a query when the caller has one to hand it. */
export function openPalette(query?: string) {
  publish({ open: true, query: query ?? paletteState.query });
}

function setOpen(open: boolean) {
  publish({ ...paletteState, open });
}

function setQuery(query: string) {
  publish({ ...paletteState, query });
}

function usePalette(): PaletteState {
  // The server has no palette open and no query typed into it, so the snapshot
  // it renders is the constant rather than the module's own state, which one
  // request must never be able to show to the next.
  return useSyncExternalStore(
    subscribe,
    () => paletteState,
    () => CLOSED,
  );
}

/** A result, and whether the member already waits for it. */
type SearchResult = CatalogResult & { mine?: boolean };

/** Beyond this the list stops being a list you read and becomes one you scroll. */
const MAX_RESULTS = 12;

const optionId = (index: number) => `umbra-search-option-${index}`;

/**
 * Search, from anywhere.
 *
 * Checking whether something is already on the server is the gesture members
 * repeat most, so it stopped being a page you navigate to and became a key you
 * press. The states still decide everything: here says so, partly here says so
 * too rather than passing for whole, and anything not here gets a button. A
 * title somebody else already asked for gets the same one: pressing it joins
 * their request, so "already requested" was a dead end with nothing behind it.
 *
 * The list is driven from the field it is typed in: arrows move a highlight,
 * Enter opens it, and the count is announced, because a result you can only
 * reach by tabbing through twelve rows is a result you scroll past.
 */
export function CommandPalette() {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();
  const palette = usePalette();

  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [highlight, setHighlight] = useState(0);

  // Keeps a slow answer from overwriting a newer one.
  const requestId = useRef(0);
  const activeRow = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!paletteState.open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const trimmed = palette.query.trim();
  const tooShort = trimmed.length < 2;

  useEffect(() => {
    if (tooShort) return;

    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const body = await request<{ results: SearchResult[] }>(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (current !== requestId.current) return;
        setResults(body.results);
        // A new answer is a new list: the highlight belongs at the top of it.
        setHighlight(0);
      } catch (error) {
        if (current !== requestId.current) return;
        setResults([]);
        toast.error(requestError(locale, error));
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [trimmed, tooShort, locale]);

  const visible = results ? results.slice(0, MAX_RESULTS) : [];
  const active =
    visible.length === 0 ? -1 : Math.min(highlight, visible.length - 1);

  // The highlight is only useful if it is on screen: twelve rows outgrow the
  // panel, and an arrow key that scrolls nothing looks like an arrow key that
  // did nothing.
  useEffect(() => {
    activeRow.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function open(result: CatalogResult) {
    setOpen(false);
    router.push(`/title/${result.kind}/${result.providerId}`);
  }

  function onFieldKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (visible.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight(Math.min(active + 1, visible.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight(Math.max(active - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const chosen = visible[active];
      if (chosen) open(chosen);
    }
  }

  async function ask(result: CatalogResult) {
    const key = `${result.kind}:${result.providerId}`;
    setPending(key);
    try {
      const body = await request<{ joined: boolean }>("/api/requests", {
        method: "POST",
        body: { kind: result.kind, providerId: result.providerId },
      });
      setSent((previous) => ({ ...previous, [key]: true }));
      toast.success(
        t(body.joined ? "status.requestJoined" : "status.requestSent"),
      );
      router.refresh();
    } catch (error) {
      toast.error(requestError(locale, error));
    } finally {
      setPending(null);
    }
  }

  return (
    <Dialog open={palette.open} onOpenChange={setOpen}>
      {/* A field, loupe and word, at every width: it is what members reach for
          most, and the one thing in the header drawn as an object. On a phone
          it takes whatever the row has left. */}
      <DialogTrigger
        className="border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground focus-visible:ring-ring/50 flex h-10 min-w-11 flex-1 items-center gap-2 rounded-full border px-3 sm:px-3.5 text-left text-sm transition-colors outline-none focus-visible:ring-3 sm:max-w-44 xl:max-w-64"
        title={t("home.searchHint")}
      >
        <SearchIcon className="text-foreground" />
        <span className="truncate">{t("common.search")}</span>
      </DialogTrigger>

      {/* Hung from the top rather than centred, at every width. On a phone the
          keyboard takes the lower half the moment the field is focused, and a
          centred panel is pushed about under it; on a desk a centred panel
          re-centres every time the list under the field grows or shrinks,
          so the field the eye is on jumps with each keystroke. Anchored, the
          panel grows downwards and the field stays put.

          The field lies on an orange head, as it does on the home page, so
          the two are recognised as one tool. A phone gives it the whole screen:
          a panel in a margin only took width from the titles. */}
      <DialogContent
        showCloseButton={false}
        className="top-0 h-dvh max-h-dvh max-w-full translate-y-0 rounded-none text-base ring-0 sm:top-[8vh] sm:h-auto sm:max-h-[84vh] sm:max-w-[min(48rem,calc(100%-2rem))] sm:rounded-3xl [&>[data-slot=dialog-body]]:flex [&>[data-slot=dialog-body]]:min-h-0 [&>[data-slot=dialog-body]]:flex-1 [&>[data-slot=dialog-body]]:flex-col [&>[data-slot=dialog-body]]:gap-0 [&>[data-slot=dialog-body]]:overflow-hidden [&>[data-slot=dialog-body]]:p-0"
      >
        <DialogTitle className="sr-only">{t("common.search")}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("search.subtitle")}
        </DialogDescription>

        <div className="umbra-sun flex shrink-0 items-center gap-2 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-4 sm:gap-3 sm:p-5">
          <div className="umbra-paper bg-card text-foreground flex min-w-0 flex-1 items-center gap-3 rounded-2xl pl-4 sm:pl-5">
            {loading ? (
              <SpinnerIcon className="text-muted-foreground size-5" />
            ) : (
              <SearchIcon className="text-muted-foreground size-5" />
            )}
            <Input
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-1p-ignore
              data-lpignore="true"
              value={palette.query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onFieldKeyDown}
              placeholder={t("search.placeholder")}
              aria-label={t("common.search")}
              role="combobox"
              aria-expanded={visible.length > 0}
              aria-controls="umbra-search-results"
              aria-activedescendant={active < 0 ? undefined : optionId(active)}
              className="h-14 border-0 bg-transparent px-0 text-lg text-ellipsis shadow-none focus-visible:ring-0 sm:h-17 sm:text-[1.375rem] md:text-[1.375rem] pointer-coarse:h-14 dark:bg-transparent"
            />
          </div>
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="hover:bg-foreground/10 [&_svg]:text-foreground size-12 rounded-xl bg-transparent inset-ring-0 pointer-coarse:size-12 [&_svg]:size-5"
              />
            }
          >
            <CloseIcon />
            <span className="sr-only">{t("common.close")}</span>
          </DialogClose>
        </div>

        {/* What the field cannot show: how many answers came back. Announced
            rather than counted on screen, because a reader who can see the
            list has already counted it. */}
        <p className="sr-only" role="status" aria-live="polite">
          {results === null || tooShort
            ? ""
            : t("search.resultsCount", { count: visible.length })}
        </p>

        {tooShort || (results === null && !loading) ? (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-3 sm:p-4">
            {/* A lone letter is told what it lacks; an empty field is offered
                the other door, for whoever came without a title. */}
            {trimmed.length === 1 ? (
              <p className="text-muted-foreground px-3 py-3 text-base">
                {t("search.hint")}
              </p>
            ) : (
              <Link
                href="/discover"
                onClick={() => setOpen(false)}
                className="hover:bg-secondary/70 focus-visible:ring-ring/50 flex items-center gap-3 rounded-xl px-3 py-3 text-lg font-medium transition-colors outline-none focus-visible:ring-3"
              >
                <CompassIcon className="size-6" aria-hidden />
                {t("picker.open")}
              </Link>
            )}
            <ShortcutHint />
          </div>
        ) : results === null ? (
          <LoadingRegion label={t("common.loading")} className="p-2 sm:p-4">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center gap-4 p-2 sm:p-3">
                <Skeleton className="aspect-[2/3] w-16 rounded-md sm:w-18" />
                <div className="flex-1">
                  <TextLine size="base" className="w-1/2" />
                  <TextLine size="xs" className="w-1/4" />
                </div>
              </div>
            ))}
          </LoadingRegion>
        ) : results.length === 0 ? (
          <div className="px-4 py-6 sm:px-6 sm:py-8">
            <p className="font-heading text-[1.75rem] leading-tight break-words">
              {t("search.noResults", { query: trimmed })}
            </p>
            <p className="text-muted-foreground mt-2 text-base">
              {t("search.noResultsHint")}
            </p>
          </div>
        ) : (
          <ul
            id="umbra-search-results"
            role="listbox"
            aria-label={t("section.results")}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-3"
          >
            {visible.map((result, index) => {
              const key = `${result.kind}:${result.providerId}`;
              const highlighted = index === active;

              return (
                <li
                  key={key}
                  id={optionId(index)}
                  role="option"
                  aria-selected={highlighted}
                  ref={highlighted ? activeRow : null}
                  onPointerMove={() => setHighlight(index)}
                  className={cn(
                    "relative flex items-center gap-3 rounded-xl p-2 sm:gap-4 sm:p-3",
                    highlighted && "pointer-fine:bg-secondary/70",
                  )}
                >
                  <div className="w-16 shrink-0 sm:w-18">
                    <Poster
                      src={result.posterUrl}
                      alt={result.title}
                      sizes="4.5rem"
                      captioned
                      className="rounded-md"
                    />
                  </div>

                  {/* The whole line opens the title; only the ask stands above
                      it. */}
                  <button
                    type="button"
                    onClick={() => open(result)}
                    className="after:focus-visible:ring-ring/50 min-w-0 flex-1 text-left outline-none after:absolute after:inset-0 after:rounded-xl after:focus-visible:ring-3"
                  >
                    <span className="font-heading line-clamp-2 text-[1.25rem] leading-tight sm:text-[1.5rem]">
                      {result.title}
                    </span>
                    <span className="text-muted-foreground mt-1 block text-sm sm:text-base">
                      {result.kind === "movie"
                        ? t("common.movie")
                        : t("common.series")}
                      {result.year ? ` · ${result.year}` : ""}
                    </span>
                  </button>

                  <Answer
                    result={result}
                    sent={Boolean(sent[key] || result.mine)}
                    sending={pending === key}
                    onAsk={() => void ask(result)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The answer to the question the palette is opened with: it is here, it is
 * partly here, or here is how to ask for it. Always at the end of the line, so
 * a list of answers is read down one column.
 */
function Answer({
  result,
  sent,
  sending,
  onAsk,
}: {
  result: CatalogResult;
  sent: boolean;
  sending: boolean;
  onAsk: () => void;
}) {
  const t = useTranslator();
  const { availability } = result;

  if (availability === "available" || availability === "partial" || sent) {
    // Saying "available" of a series with holes sent members to a page that
    // then had to take it back, season by season.
    const [Icon, label] =
      availability === "available"
        ? ([CheckIcon, "status.availableShort"] as const)
        : availability === "partial"
          ? ([CircleHalfIcon, "status.partialPill"] as const)
          : ([CheckIcon, "status.requestedShort"] as const);
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium sm:text-base">
        <Icon
          className={cn(
            "size-3.5",
            availability === "available"
              ? "text-primary"
              : "text-muted-foreground",
          )}
          aria-hidden
        />
        {t(label)}
      </span>
    );
  }

  // Somebody else asking first is no reason to stop offering it: the same
  // button joins their request, and says that it does.
  const label = t(
    availability === "requested" ? "status.requestToo" : "status.request",
  );
  return (
    <Button
      size="lg"
      className="relative z-10 h-11 rounded-xl px-4 text-base pointer-coarse:h-11 sm:px-5"
      aria-label={`${label} : ${result.title}`}
      disabled={sending}
      onClick={onAsk}
    >
      {sending ? <SpinnerIcon /> : null}
      {label}
    </Button>
  );
}

function isApplePlatform(): boolean {
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform);
}

/**
 * The key that opens the palette, named once, where it is learnt: in the
 * empty palette itself. Hidden on a touch screen, where there is no key to
 * press, and the modifier follows the keyboard the visitor actually has.
 */
function ShortcutHint() {
  const t = useTranslator();
  const apple = useSyncExternalStore(
    () => () => {},
    isApplePlatform,
    () => false,
  );
  return (
    <p className="text-muted-foreground hidden items-center gap-1.5 px-3 text-xs sm:pointer-fine:flex">
      <kbd>{apple ? "Cmd" : "Ctrl"}</kbd>
      <kbd>K</kbd>
      <span>{t("search.shortcut")}</span>
    </p>
  );
}

/**
 * The hero's half of the same thing: a field you can read, which opens the one
 * palette in the header rather than a second copy of it.
 *
 * On arrival the question is usually "is this already here", and the answer
 * should not need a destination, so it comes first on the page.
 */
export function SearchField() {
  const t = useTranslator();
  const apple = useSyncExternalStore(
    () => () => {},
    isApplePlatform,
    () => false,
  );
  // Drawn as the field it stands for, placeholder and all, rather than as a
  // button that says "Search": a front door is recognised by its shape. A
  // button underneath, since it opens a dialog rather than taking the text
  // itself.
  return (
    <button
      type="button"
      onClick={() => openPalette()}
      title={t("home.searchHint")}
      className="umbra-paper bg-card text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex h-16 w-full items-center gap-3 rounded-2xl py-2 pr-2 pl-5 text-left text-base transition-colors outline-none focus-visible:ring-3 sm:h-18 sm:pl-6 sm:text-lg"
    >
      <SearchIcon className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        {t("home.searchPlaceholder")}
      </span>
      <span
        className="hidden shrink-0 items-center gap-1 lg:pointer-fine:flex"
        aria-hidden
      >
        <kbd>{apple ? "Cmd" : "Ctrl"}</kbd>
        <kbd>K</kbd>
      </span>
      <span
        className="bg-foreground text-background flex h-full shrink-0 items-center rounded-xl px-4 text-base font-medium sm:px-6"
        aria-hidden
      >
        {t("common.search")}
      </span>
    </button>
  );
}

/** The way to the palette from a page whose next step is finding a title. */
export function SearchButton({ label }: { label: string }) {
  return (
    <Button onClick={() => openPalette()}>
      <SearchIcon />
      {label}
    </Button>
  );
}

/**
 * An address that carries a search opens on it.
 *
 * `/request?q=` forwards here, and the palette opens with the query typed in,
 * which is what that address promises.
 */
export function SearchOnArrival({ query }: { query: string }) {
  useEffect(() => {
    if (query.trim().length > 0) openPalette(query);
  }, [query]);

  return null;
}
