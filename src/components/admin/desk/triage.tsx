import Link from "@/components/link";
import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import {
  RowMenu,
  type RowActionsProps,
  type RowMove,
} from "@/components/admin/row-actions";
import { useMove, type Move } from "@/components/admin/use-move";
import { WaitingList } from "@/components/admin/waiting-list";
import { FlagIcon } from "@/components/icons";
import { NightPicture, Still } from "@/components/night-picture";
import { Poster } from "@/components/poster";
import { Score } from "@/components/score";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** What the metadata provider adds, when it answers. */
export type TriageDetail = {
  genres: string;
  /** How long it is: the hours of a film, the episodes of a series. */
  length: string | null;
  score: { value: string; title: string } | null;
  /** In bytes, for a series whose length only the provider knows. */
  size: number | null;
  backdropUrl: string | null;
};

export type TriageItem = {
  id: string;
  href: string;
  title: string;
  posterUrl: string | null;
  /** The kind and the year, or the place a report points at. */
  facts: string;
  /** For a report: what is wrong. */
  fault: string | null;
  waiting: string[];
  /** Said after the names: "waits since yesterday". */
  since: { label: string; date: string };
  /** Asked again, and when it was taken off the server. */
  reasked: string | null;
  removed: string | null;
  size: number | null;
  detail: Promise<TriageDetail | null>;
  decide: NonNullable<RowActionsProps["decide"]>;
  links: RowActionsProps["links"];
  menu: RowActionsProps["menu"];
};

/**
 * What waits for an answer, one at a time, across the head of the desk, in the
 * dark of its own picture. With nothing left the area goes back to the mist.
 *
 * The poster, the title, one line of what it is, one line of who waits, and the
 * room it takes against the room left. Nothing else: the story of a film is one
 * press away, behind its title, and nobody reads it to answer. The three answers
 * stand right under, always at the same spot: a dozen asks are cleared by
 * pressing it, or the same key. The next one takes the place as soon as an answer
 * leaves, and the one answered comes back if the answer was refused.
 *
 * What the provider knows arrives behind: the buttons work before it does, and
 * without it.
 */
export function Triage({
  id,
  items,
  total,
  freeBytes,
  more,
  empty,
}: {
  /** Of the heading, which names the section around. */
  id: string;
  items: TriageItem[];
  /** Everything waiting, what is further back than this line included. */
  total: number;
  freeBytes: number | null;
  /** The way to what is further back than this line. */
  more?: React.ReactNode;
  /** Shown in place of the room once everything is answered. */
  empty: React.ReactNode;
}) {
  const t = useTranslator();
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [chosen, setChosen] = useState<string | null>(null);

  // Forgotten once the page no longer lists them, so an ask reopened later is
  // not taken for one that has just been answered. The first promise of an ask
  // is kept: every refresh hands over a new one, for the same answer.
  const [seen, setSeen] = useState(items);
  const [details, setDetails] = useState<ReadonlyMap<string, Detail>>(
    () => new Map(items.map((item) => [item.id, item.detail])),
  );
  if (seen !== items) {
    setSeen(items);
    setAnswered(
      new Set(items.flatMap(({ id }) => (answered.has(id) ? [id] : []))),
    );
    setDetails(
      new Map(
        items.map((item) => [item.id, details.get(item.id) ?? item.detail]),
      ),
    );
  }

  const left = items.filter(({ id }) => !answered.has(id));
  const at = Math.max(
    0,
    left.findIndex(({ id }) => id === chosen),
  );
  const item = left[at];
  const next = left[at + 1] ?? left[at - 1];
  const step = (by: number) => {
    const target = left[at + by];
    if (target) setChosen(target.id);
  };

  const { anchor, start, dialog } = useMove({
    leave: (move) => {
      const id = idOf(move);
      setAnswered((current) => new Set(current).add(id));
      if (id === item?.id) setChosen(next?.id ?? null);
    },
    back: (move) => {
      const id = idOf(move);
      setAnswered((current) => {
        const kept = new Set(current);
        kept.delete(id);
        return kept;
      });
      setChosen(id);
    },
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!item || event.repeat || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isElsewhere(event.target) || !isInView(anchor.current)) return;
    const { accept, hold, refuse } = item.decide;
    const key = event.key.toLowerCase();
    const move =
      key === "a"
        ? accept
        : key === "r"
          ? refuse
          : key === t("admin.desk.holdKey").toLowerCase()
            ? // The letter is the one of putting off, which a report has not.
              item.fault
              ? undefined
              : hold
            : undefined;
    if (move) start(move);
    else if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  // Counted down here, so the figure leaves with the answer.
  const waiting = total - answered.size;
  const heading = (
    <h2 id={id} className="umbra-title-3">
      {t("admin.desk.decide")}
      {waiting > 0 ? (
        <span className="text-muted-foreground ml-2.5 tabular-nums">
          {waiting}
        </span>
      ) : null}
    </h2>
  );

  if (!item)
    return (
      <section aria-labelledby={id} className="umbra-sun border-b">
        <div className={cn(ROOM, "pb-8 lg:pb-10")}>
          {heading}
          {empty}
          {dialog}
        </div>
      </section>
    );

  const detail = details.get(item.id) ?? item.detail;

  return (
    <section
      aria-labelledby={id}
      className="dark umbra-night umbra-cut-foot relative isolate overflow-hidden dark:[--background:var(--card)]!"
    >
      {/* The picture of the next one is hung behind already, as its poster is. */}
      <NightPicture className="-z-10 [--words:-12rem] max-lg:opacity-30">
        {[next, item].map((one) =>
          one ? (
            <Suspense key={one.id} fallback={null}>
              <Backdrop
                item={one}
                detail={details.get(one.id) ?? one.detail}
                lit={one === item}
              />
            </Suspense>
          ) : null,
        )}
      </NightPicture>
      <div
        ref={anchor}
        className={cn(ROOM, "pb-[calc(var(--umbra-slant)+1.5rem)]")}
      >
        <div className="flex items-start justify-between gap-4">
          {heading}
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm font-medium">
            {item.fault ? (
              <span className="flex items-center gap-1.5">
                <FlagIcon aria-hidden />
                {t("admin.desk.report")}
              </span>
            ) : null}
            {item.reasked ? <Badge>{item.reasked}</Badge> : null}
            {item.removed ? <span>{item.removed}</span> : null}
            <span className="bg-background/80 text-foreground [&_button]:text-foreground rounded-lg">
              <RowMenu
                title={item.title}
                links={item.links}
                menu={item.menu}
                start={start}
              />
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-5 @xl:mt-6 @xl:grid-rows-[1fr_auto] @xl:gap-x-8 @5xl:grid-cols-[auto_minmax(0,1fr)_20rem]">
          {/* The next one is hung behind already, so it is there at once. */}
          <div className="relative w-24 self-start @xl:row-span-2 @xl:w-48">
            {[next, item].map((one) =>
              one ? (
                <Poster
                  key={one.id}
                  src={one.posterUrl}
                  alt={one.title}
                  captioned
                  sizes="(min-width: 640px) 11rem, 6rem"
                  className={cn(
                    "rounded-xl border-0 transition-opacity duration-(--motion-turn) motion-reduce:transition-none",
                    one !== item && "absolute inset-0 opacity-0",
                  )}
                />
              ) : null,
            )}
          </div>

          <div className="max-w-lg min-w-0 @xl:self-end" aria-live="polite">
            <h3
              className={cn(
                "line-clamp-3 pb-1 text-balance break-words",
                titleSize(item.title),
              )}
            >
              <Link
                href={item.href}
                className="focus-visible:ring-ring rounded-md decoration-2 underline-offset-8 outline-none hover:underline focus-visible:ring-3"
              >
                {item.title}
              </Link>
            </h3>
            <Suspense
              key={item.id}
              fallback={
                <Facts item={item} detail={null} freeBytes={freeBytes} />
              }
            >
              <Told item={item} detail={detail} freeBytes={freeBytes} />
            </Suspense>
          </div>

          <div className="col-span-full grid max-w-lg grid-cols-[1.2fr_1.2fr_1fr] gap-2 self-end @xl:col-span-1 @xl:col-start-2">
            <Answer
              move={item.decide.accept}
              start={start}
              hint="A"
              className="bg-primary text-primary-foreground hover:bg-primary/85"
            />
            <Answer
              move={item.decide.hold}
              start={start}
              hint={!item.fault ? t("admin.desk.holdKey") : undefined}
              className="bg-secondary text-secondary-foreground hover:bg-secondary/75"
            />
            <Answer
              move={item.decide.refuse}
              start={start}
              hint="R"
              className="bg-secondary text-secondary-foreground hover:bg-secondary/75"
            />
          </div>

          {left.length > 1 || more ? (
            /* In the column of what stands beside the work, further down. */
            <div className="col-span-full min-w-0 @5xl:col-span-1 @5xl:col-start-3 @5xl:row-span-2 @5xl:row-start-1 @5xl:-m-3 @5xl:self-end @5xl:rounded-2xl @5xl:bg-background/80 @5xl:p-3">
              {left.length > 1 ? (
                <>
                  <p className="mb-1 text-sm font-medium">
                    {t("admin.desk.line")}
                  </p>
                  <Line items={left} current={item.id} choose={setChosen} />
                </>
              ) : null}
              {more}
            </div>
          ) : null}
        </div>
        {dialog}
      </div>
    </section>
  );
}

/** As tall as what it holds, and as wide as the lists under it. */
const ROOM =
  "@container flex max-w-[145rem] flex-col px-4 pt-6 sm:px-6 lg:px-10 lg:pt-10";

/** The picture of a title, faded in once there is something to show. */
function Backdrop({
  item,
  detail,
  lit,
}: {
  item: TriageItem;
  detail: Detail;
  lit: boolean;
}) {
  const known = use(detail);
  const [settled, setSettled] = useState(false);
  return (
    <div
      className={cn(
        "absolute inset-0 transition-opacity duration-(--motion-move) motion-reduce:transition-none",
        !(lit && settled) && "opacity-0",
      )}
    >
      <Still
        backdropUrl={known?.backdropUrl ?? null}
        posterUrl={item.posterUrl}
        onSettled={() => setSettled(true)}
      />
    </div>
  );
}

/** A long title is read, not cut. */
function titleSize(title: string): string {
  if (title.length > 40) return "umbra-heading-2";
  return title.length > 22 ? "umbra-title-3" : "umbra-title-2";
}

type Detail = TriageItem["detail"];

/** A move names its row by its address, which is all a write has of it. */
function idOf(move: Move): string {
  return move.url.slice(move.url.lastIndexOf("/") + 1);
}

/** The keys belong to whatever is being typed into, or is open on top. */
function isElsewhere(target: EventTarget | null): boolean {
  return (
    document.querySelector("[role=dialog], [role=menu]") !== null ||
    (target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.closest("input, textarea, select") !== null))
  );
}

/** Nothing is answered by a key while what it answers is off the screen. */
function isInView(room: HTMLElement | null): boolean {
  const box = room?.getBoundingClientRect();
  return box !== undefined && box.bottom > 120 && box.top < innerHeight - 120;
}

/** One of the three answers. A place with nothing to offer stays empty. */
function Answer({
  move,
  start,
  hint,
  className,
}: {
  move?: RowMove;
  start: (move: Move) => void;
  hint?: string;
  className: string;
}) {
  if (!move) return <span />;
  return (
    <Button
      aria-keyshortcuts={hint}
      title={hint ? `${String(move.label)} (${hint})` : undefined}
      // A second press of the same gesture would answer the next one unread.
      onClick={(event) => {
        if (event.detail <= 1) start(move);
      }}
      className={cn(
        "h-12 min-w-0 rounded-xl px-2 text-base font-semibold pointer-coarse:h-12",
        className,
      )}
    >
      <span className="truncate">{move.short ?? move.label}</span>
      {hint ? (
        <kbd
          aria-hidden
          className="ml-1.5 hidden h-6 min-w-6 border-current/40 bg-transparent text-current @2xl:pointer-fine:inline-flex"
        >
          {hint}
        </kbd>
      ) : null}
    </Button>
  );
}

type Known = {
  item: TriageItem;
  detail: TriageDetail | null;
  freeBytes?: number | null;
};

/** The same words, once the provider has answered. */
function Told({ detail, ...rest }: Omit<Known, "detail"> & { detail: Detail }) {
  return <Facts detail={use(detail)} {...rest} />;
}

/** What it is, who waits, and what it weighs: a line each. */
function Facts({ item, detail, freeBytes = null }: Known) {
  const t = useTranslator();
  const locale = useLocale();
  const size = detail?.size ?? item.size;
  const tooBig = size !== null && freeBytes !== null && size > freeBytes;

  return (
    <div className="mt-1.5 space-y-1.5 text-base">
      {item.fault ? (
        <p className="text-lg font-semibold text-balance">{item.fault}</p>
      ) : null}
      {/* On a phone the genres and the score, which come later, take two more
          lines: their room is kept, so the buttons under them never move. */}
      <p
        className={cn(
          "flex flex-wrap content-start items-center gap-x-3",
          !item.fault && "max-sm:min-h-[3lh]",
        )}
      >
        {[item.facts, ...(item.fault ? [] : [detail?.length, detail?.genres])]
          .filter(Boolean)
          .join(" · ")}
        {!item.fault && detail?.score ? (
          <span title={detail.score.title}>
            <Score value={detail.score.value} className="text-foreground" />
          </span>
        ) : null}
      </p>
      <p>
        {item.waiting.length > 0 ? (
          <>
            <WaitingList names={item.waiting} title={item.title} />{" "}
            <span title={item.since.date}>
              {t("admin.desk.waits", {
                count: item.waiting.length,
                since: item.since.label,
              })}
            </span>
          </>
        ) : (
          <span title={item.since.date}>{item.since.label}</span>
        )}
      </p>
      {size !== null ? (
        <div className="max-w-80 pt-2">
          <p className="tabular-nums">
            <span
              className={cn(
                "text-lg font-semibold",
                // Said in ink on its own ground: a weight that is too much is a fact, not a failure.
                tooBig &&
                  "bg-foreground text-background -ml-1.5 rounded-md px-1.5",
              )}
            >
              {formatBytes(size, locale)}
            </span>{" "}
            {freeBytes === null
              ? t("admin.desk.weight")
              : t("admin.desk.weightOf", {
                  free: formatBytes(freeBytes, locale),
                })}
          </p>
          {freeBytes ? (
            <span
              aria-hidden
              className="bg-foreground/20 mt-1.5 block h-1.5 overflow-hidden rounded-full"
            >
              <span
                className="bg-foreground block h-full min-w-1.5 rounded-full"
                style={{ width: `${Math.min(100, (size / freeBytes) * 100)}%` }}
              />
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Everything waiting, in the order it came, the one in hand lit. */
function Line({
  items,
  current,
  choose,
}: {
  items: TriageItem[];
  current: string;
  choose: (id: string) => void;
}) {
  const t = useTranslator();
  const rail = useRef<HTMLUListElement>(null);

  // Along the line only: the page itself never moves under the reader.
  const follow = useCallback(() => {
    const lit = rail.current?.querySelector<HTMLElement>("[aria-current]");
    if (!rail.current || !lit) return;
    const { offsetLeft, offsetWidth } = lit;
    const { scrollLeft, clientWidth } = rail.current;
    if (
      offsetLeft < scrollLeft + offsetWidth ||
      offsetLeft + 2 * offsetWidth > scrollLeft + clientWidth
    )
      rail.current.scrollTo({ left: offsetLeft - clientWidth / 2 });
  }, []);
  useEffect(follow, [follow, current]);

  return (
    <ul
      ref={rail}
      aria-label={t("admin.desk.line")}
      className="umbra-rail relative -mx-1 flex gap-2 overflow-x-auto px-1 pt-2 pb-1 @xl:gap-2.5"
    >
      {items.map((item) => {
        const lit = item.id === current;
        return (
          <li key={item.id} className="shrink-0">
            <button
              type="button"
              aria-current={lit || undefined}
              aria-label={
                item.fault
                  ? `${item.title} · ${t("admin.desk.report")}`
                  : item.title
              }
              title={item.title}
              onClick={() => choose(item.id)}
              className={cn(
                "focus-visible:ring-ring relative block w-11 rounded-md transition-transform outline-none focus-visible:ring-3 @xl:w-14",
                lit
                  ? "ring-foreground ring-3"
                  : "hover:-translate-y-1 motion-reduce:hover:translate-y-0",
              )}
            >
              <Poster
                src={item.posterUrl}
                alt={item.title}
                captioned
                sizes="4rem"
                className="rounded-md"
              />
              {item.fault ? (
                <span className="bg-foreground text-background absolute top-1 right-1 grid size-5 place-items-center rounded-full">
                  <FlagIcon className="size-3" aria-hidden />
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
