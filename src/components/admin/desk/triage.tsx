"use client";

import Link from "next/link";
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
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FlagIcon,
} from "@/components/icons";
import { Poster } from "@/components/poster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** What the metadata provider adds, when it answers. */
export type TriageDetail = {
  overview: string | null;
  genres: string;
  /** How long it is: the hours of a film, the episodes of a series. */
  length: TriageFigure | null;
  score: TriageFigure | null;
  /** In bytes, for a series whose length only the provider knows. */
  size: number | null;
};

export type TriageFigure = { value: string; label: string; title?: string };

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
 * What waits for an answer, one at a time, on the orange of the workspace.
 *
 * What it is, who has been waiting since when, and the figures an answer is
 * weighed on: the size against the room left first of all. The poster stands
 * beside them, and the three answers never move: a
 * dozen asks are cleared by pressing the same spot, or the same key. The next
 * one takes the place as soon as an answer leaves, and the one answered comes
 * back if the answer was refused.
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
    <h2
      id={id}
      className="font-heading text-[1.75rem] leading-[1.1] sm:text-4xl"
    >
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
      <div className={ROOM}>
        {heading}
        {empty}
        {dialog}
      </div>
    );

  const detail = details.get(item.id) ?? item.detail;

  return (
    // One height whatever is in hand, so the answers stay where they are.
    <div ref={anchor} className={ROOM}>
      <div className="flex items-start justify-between gap-4">
        {heading}
        <p className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm font-medium">
          {item.fault ? (
            <span className="flex items-center gap-1.5">
              <FlagIcon aria-hidden />
              {t("admin.desk.report")}
            </span>
          ) : null}
          {item.reasked ? <Badge>{item.reasked}</Badge> : null}
          {item.removed ? <span>{item.removed}</span> : null}
        </p>
      </div>

      <div className="mt-4 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-5 @xl:mt-8 @xl:gap-x-8">
        <div className="min-w-0" aria-live="polite">
          <p className="text-base leading-snug font-medium @xl:text-lg">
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
          <h3
            className={cn(
              "font-heading mt-2 line-clamp-4 pb-1 text-balance break-words",
              titleSize(item.title),
              // After the size, which would set it back.
              "leading-[0.98]",
            )}
          >
            <Link
              href={item.href}
              className="focus-visible:ring-ring/50 rounded-md decoration-2 underline-offset-8 outline-none hover:underline focus-visible:ring-3"
            >
              {item.title}
            </Link>
          </h3>
          <Suspense
            key={item.id}
            fallback={<Facts item={item} detail={null} />}
          >
            <Told item={item} detail={detail} as={Facts} />
          </Suspense>
          <div className="hidden @xl:block">
            <Suspense
              key={item.id}
              fallback={
                <Weighing item={item} detail={null} freeBytes={freeBytes} />
              }
            >
              <Told
                item={item}
                detail={detail}
                freeBytes={freeBytes}
                as={Weighing}
              />
            </Suspense>
          </div>
        </div>

        {/* The next one is hung behind already, so it is there at once. */}
        <div className="relative w-28 @xl:w-[clamp(12rem,31cqw,21rem)]">
          {[next, item].map((one) =>
            one ? (
              <Poster
                key={one.id}
                src={one.posterUrl}
                alt={one.title}
                captioned
                sizes="(min-width: 640px) 21rem, 7rem"
                className={cn(
                  "rotate-3 rounded-lg shadow-xl transition-opacity duration-200 motion-reduce:transition-none @xl:rounded-2xl",
                  one !== item && "absolute inset-0 opacity-0",
                )}
              />
            ) : null,
          )}
        </div>

        <div className="col-span-full @xl:hidden">
          <Suspense
            key={item.id}
            fallback={
              <Weighing item={item} detail={null} freeBytes={freeBytes} />
            }
          >
            <Told
              item={item}
              detail={detail}
              freeBytes={freeBytes}
              as={Weighing}
            />
          </Suspense>
        </div>
      </div>

      <div className="mt-5 flex items-end gap-3">
        <div className="min-w-0 flex-1">
          {left.length > 1 ? (
            <Line items={left} current={item.id} choose={setChosen} />
          ) : null}
          {more}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {left.length > 1 ? (
            <>
              <Button
                size="icon-lg"
                variant="ghost"
                aria-label={t("admin.desk.previous")}
                disabled={at === 0}
                onClick={() => step(-1)}
                className="pointer-coarse:size-11 max-sm:hidden"
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                size="icon-lg"
                variant="ghost"
                aria-label={t("admin.desk.next")}
                disabled={at === left.length - 1}
                onClick={() => step(1)}
                className="pointer-coarse:size-11 max-sm:hidden"
              >
                <ChevronRightIcon />
              </Button>
            </>
          ) : null}
          <RowMenu
            title={item.title}
            links={item.links}
            menu={item.menu}
            start={start}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[1.35fr_1fr_1fr] gap-2 @xl:mt-5 @xl:grid-cols-[1.6fr_1fr_1fr] @xl:gap-3">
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
          className="bg-card text-card-foreground hover:bg-card/80"
        />
        <Answer
          move={item.decide.refuse}
          start={start}
          hint="R"
          className="bg-secondary text-secondary-foreground hover:bg-secondary/75"
        />
      </div>
      {dialog}
    </div>
  );
}

/** The first screen, whole: under the header, and under the bar on a phone. */
const ROOM =
  "@container flex min-h-[max(39rem,calc(100svh-7.5rem))] flex-col px-4 pt-6 pb-[calc(var(--umbra-slant)+1rem)] sm:px-6 lg:min-h-[clamp(44rem,calc(100svh-4rem),60rem)] lg:px-10 lg:pt-10 xl:pr-20 xl:pb-10";

/** As large as its length lets it be: a long title is read, not cut. */
function titleSize(title: string): string {
  if (title.length <= 14)
    return "text-[2.75rem] @xl:text-[clamp(3.5rem,12cqw,6.25rem)]";
  if (title.length <= 30)
    return "text-[2.25rem] @xl:text-[clamp(3rem,9cqw,5rem)]";
  return "text-[1.75rem] @xl:text-[clamp(2.25rem,6cqw,3.5rem)]";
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
      // A second press of the same gesture would answer the next one unread.
      onClick={(event) => {
        if (event.detail <= 1) start(move);
      }}
      className={cn(
        "h-14 min-w-0 rounded-xl px-2 text-base font-semibold pointer-coarse:h-14 @xl:h-17 @xl:rounded-2xl @xl:text-lg",
        className,
      )}
    >
      {move.short ? (
        <>
          <span className="@4xl:hidden">{move.short}</span>
          <span className="hidden @4xl:inline">{move.label}</span>
        </>
      ) : (
        <span className="truncate">{move.label}</span>
      )}
      {hint ? (
        <kbd
          aria-hidden
          className="ml-1.5 hidden h-6 min-w-6 border-current/40 bg-transparent text-current @xl:pointer-fine:inline-flex"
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
function Told({
  detail,
  as: Words,
  ...rest
}: Omit<Known, "detail"> & {
  detail: Detail;
  as: (props: Known) => React.ReactNode;
}) {
  return <Words detail={use(detail)} {...rest} />;
}

/** The kind of title it is, or the place that is wrong. */
function Facts({ item, detail }: Known) {
  return (
    <p className="mt-3 text-base leading-snug @xl:text-lg">
      {[item.facts, item.fault ? null : detail?.genres]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}

/** What the answer is weighed on, then what it is about. */
function Weighing({ item, detail, freeBytes = null }: Known) {
  const t = useTranslator();
  const locale = useLocale();
  const size = detail?.size ?? item.size;
  const tooBig = size !== null && freeBytes !== null && size > freeBytes;

  return (
    <>
      {item.fault ? (
        <p className="font-heading mt-5 text-2xl leading-tight text-balance @xl:mt-7 @xl:text-4xl">
          {item.fault}
        </p>
      ) : null}
      <dl className="mt-5 flex min-h-15 flex-wrap gap-x-4 gap-y-4 @xl:mt-7 @xl:gap-x-7">
        {size !== null ? (
          <Figure
            value={formatBytes(size, locale)}
            // Said in ink on its own ground: red is not read on the orange.
            strong={tooBig}
            label={
              freeBytes === null
                ? t("admin.desk.weight")
                : t("admin.desk.weightOf", {
                    free: formatBytes(freeBytes, locale),
                  })
            }
          />
        ) : null}
        {item.fault || !detail ? null : (
          <>
            {detail.length ? <Figure {...detail.length} /> : null}
            {detail.score ? <Figure {...detail.score} /> : null}
          </>
        )}
      </dl>
      {!item.fault && detail?.overview ? (
        <p className="mt-5 line-clamp-2 max-w-[52ch] text-base text-pretty">
          {detail.overview}
        </p>
      ) : null}
    </>
  );
}

function Figure({
  value,
  label,
  title,
  strong = false,
}: TriageFigure & { strong?: boolean }) {
  return (
    <div title={title} className="flex flex-col-reverse justify-end">
      <dt className="mt-1 text-[0.8125rem] font-medium @xl:text-sm">{label}</dt>
      <dd>
        <span
          className={cn(
            "umbra-figure text-[2rem] whitespace-nowrap @xl:text-5xl",
            strong && "bg-foreground text-background -mx-1.5 rounded-lg px-1.5",
          )}
        >
          {value}
        </span>
      </dd>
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
                "focus-visible:ring-ring/50 relative block w-11 rounded-md transition-transform outline-none focus-visible:ring-3 @xl:w-16",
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
