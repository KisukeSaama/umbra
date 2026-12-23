import Link from "next/link";

import { LikersDialog } from "@/components/admin/likers-dialog";
import {
  ROW_BUTTON,
  RowActions,
  type RowMove,
} from "@/components/admin/row-actions";
import { formatPercent } from "@/components/formatting";
import {
  ExternalLinkIcon,
  PinIcon,
  PollIcon,
  ThumbsDownIcon,
} from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { isFeaturedNow } from "@/lib/announcements";
import type { publishedHistory } from "@/lib/domain/announcements";
import type { PollView } from "@/lib/domain/polls";
import { dateParts, formatDate } from "@/lib/format";
import type { Locale, TranslationKey, Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { plainText } from "@/lib/markdown";
import { monthKey, monthName } from "@/lib/months";
import { cn } from "@/lib/utils";
import { pollOutcome } from "@/lib/votes";

type Sent = Awaited<ReturnType<typeof publishedHistory>>[number];

/**
 * What went out, told by date like the journal members read.
 *
 * Each note says what became of it: how many had it in front of them, how it
 * was met, what its question decided. The reach is a count and nothing else;
 * who has not read it is nobody's business, not even the staff's.
 */
export async function History({
  notes,
  members,
  likers,
  editHref,
}: {
  notes: Sent[];
  members: number;
  likers: Map<string, string[]>;
  editHref: (id: string) => string;
}) {
  const { t, locale } = await getI18n();
  const months: { key: string; notes: Sent[] }[] = [];
  for (const note of notes) {
    const date = note.publishedAt ?? note.createdAt;
    const key = monthKey(date);
    if (months.at(-1)?.key !== key) months.push({ key, notes: [] });
    months.at(-1)?.notes.push(note);
  }
  const now = new Date();

  return (
    <div className="border-border/70 divide-border/70 divide-y border-t">
      {months.map((month) => {
        const { month: name, year } = monthName(month.key, locale, now);
        return (
          <section
            key={month.key}
            aria-label={`${name} ${year ?? ""}`.trim()}
            className="grid gap-x-6 lg:grid-cols-[6.5rem_minmax(0,1fr)]"
          >
            <h3 className="text-muted-foreground pt-4 text-sm lg:pt-[1.1rem]">
              {name}
              {year ? ` ${year}` : null}
            </h3>
            <ul className="divide-border/70 min-w-0 divide-y">
              {month.notes.map((note) => (
                <Row
                  key={note.id}
                  note={note}
                  members={members}
                  likers={likers.get(note.id) ?? []}
                  editHref={editHref(note.id)}
                  t={t}
                  locale={locale}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Row({
  note,
  members,
  likers,
  editHref,
  t,
  locale,
}: {
  note: Sent;
  members: number;
  likers: string[];
  editHref: string;
  t: Translator;
  locale: Locale;
}) {
  const { id, title, poll, reactions } = note;
  const date = note.publishedAt ?? note.createdAt;
  const out = note.link?.url ?? note.embed?.url;

  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-3 py-3.5 transition-opacity data-leaving:opacity-40 xl:grid-cols-[2rem_minmax(0,1fr)_11.5rem_5rem_auto] xl:gap-x-4">
      <time
        dateTime={date.toISOString()}
        title={formatDate(date, locale, "long")}
        className="umbra-figure umbra-figure-3 pt-0.5"
      >
        {dateParts(date, locale).day}
      </time>

      <div className="min-w-0">
        <p className="text-base font-medium text-pretty">
          <Link
            href={`/news#${id}`}
            className="focus-visible:ring-ring/50 rounded-sm outline-none hover:underline focus-visible:ring-3"
          >
            {title}
          </Link>
          {isFeaturedNow(note) ? (
            <span
              title={t("admin.announcements.front")}
              className="text-primary ml-2 inline-block align-[-0.15em]"
            >
              <PinIcon aria-label={t("admin.announcements.front")} />
            </span>
          ) : null}
        </p>
        <p className="text-muted-foreground line-clamp-2 text-sm sm:line-clamp-1">
          {t(`news.category.${note.category}` as TranslationKey)}
          {" · "}
          {out ? (
            <>
              <a
                href={out}
                target="_blank"
                rel="noreferrer noopener"
                title={out}
                className="hover:text-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
              >
                {new URL(out).hostname}
                <ExternalLinkIcon className="ml-1 inline size-3.5 align-[-0.1em]" />
              </a>
              {" · "}
            </>
          ) : null}
          {plainText(note.content)}
        </p>
        {poll ? (
          <p className="mt-1 flex items-start gap-1.5 text-sm">
            <PollIcon className="text-muted-foreground mt-1" aria-hidden />
            <span className="min-w-0">{outcome(poll, t, locale)}</span>
          </p>
        ) : null}
      </div>

      {/* Under the note until there is a column for each. */}
      <div className="col-start-2 row-start-2 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 xl:contents">
        <Reach seenBy={note.seenBy} members={members} t={t} />
        <div className="text-muted-foreground flex items-center gap-1 text-sm tabular-nums">
          {reactions.likes > 0 ? (
            <LikersDialog
              title={title}
              likes={reactions.likes}
              names={likers}
            />
          ) : null}
          {reactions.dislikes > 0 ? (
            <span
              title={t("admin.announcements.dislikes")}
              className="inline-flex items-center gap-1 px-1.5"
            >
              <ThumbsDownIcon />
              {reactions.dislikes}
            </span>
          ) : null}
        </div>
      </div>

      <div className="col-start-3 row-start-1 -mt-1 flex items-center gap-1 xl:col-start-5">
        <Link
          href={editHref}
          className={cn(
            buttonVariants({ size: "sm", variant: "ghost" }),
            ROW_BUTTON,
            "max-sm:hidden",
          )}
        >
          {t("admin.announcements.editAction")}
        </Link>
        <RowActions
          title={title}
          open={{ href: editHref, label: t("admin.announcements.editAction") }}
          menu={menuOf(note, t)}
        />
      </div>
    </li>
  );
}

/** How far it went, in words, over a line that says it at a glance. */
function Reach({
  seenBy,
  members,
  t,
}: {
  seenBy: number;
  members: number;
  t: Translator;
}) {
  return (
    <div className="text-sm xl:pt-0.5">
      <p
        className={cn("tabular-nums", seenBy === 0 && "text-muted-foreground")}
      >
        {seenBy === 0
          ? t("admin.announcements.seen.none")
          : t("admin.announcements.seen", { count: seenBy, total: members })}
      </p>
      <span
        aria-hidden
        className="bg-foreground/8 mt-1.5 hidden h-1 overflow-hidden rounded-full xl:block"
      >
        <span
          className="bg-foreground/45 block h-full rounded-full"
          style={{ width: `${members ? (seenBy / members) * 100 : 0}%` }}
        />
      </span>
    </div>
  );
}

function outcome(poll: PollView, t: Translator, locale: Locale): string {
  if (!poll.closed)
    return `${t("admin.announcements.question")} · ${t("poll.votes", { count: poll.totalVotes })}`;
  const { winners } = pollOutcome(poll);
  if (winners.length === 0) return t("poll.outcome.none");
  return t("admin.announcements.outcome", {
    answer: new Intl.ListFormat(locale).format(
      winners.map((option) => option.label),
    ),
    percent: formatPercent(winners[0].share, locale),
  });
}

function menuOf(note: Sent, t: Translator): RowMove[] {
  const url = `/api/admin/announcements/${note.id}`;
  const { poll } = note;
  const pinned = isFeaturedNow(note);
  const moves: RowMove[] = [
    {
      label: t(
        pinned
          ? "admin.announcements.feature.unpin"
          : "admin.announcements.feature.pin",
      ),
      url,
      body: { featured: pinned ? null : { until: null } },
    },
  ];
  // Past its end date a question stays closed whatever is pressed, and opening
  // it would ring every bell for nothing.
  if (poll && !poll.active && (!poll.endsAt || poll.endsAt > new Date()))
    moves.push({
      label: t("admin.polls.activate"),
      ask: t("admin.polls.activateAsk"),
      url: `/api/admin/polls/${poll.id}`,
      body: { active: true },
    });
  moves.push({
    label: t("common.delete"),
    url,
    method: "DELETE",
    confirm: t("common.confirmDelete"),
  });
  return moves;
}
