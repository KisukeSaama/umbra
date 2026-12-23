import { QueueRow } from "@/components/admin/queue-row";
import { QueueSelectBox } from "@/components/admin/queue-selection";
import type { RowMove } from "@/components/admin/row-actions";
import { since } from "@/components/admin/since";
import { WaitingList } from "@/components/admin/waiting-list";
import { Badge } from "@/components/ui/badge";
import type { ReportStatus } from "@/lib/db/schema";
import type { ReportRow } from "@/lib/domain/reports";
import type { SeasonGap } from "@/lib/domain/season-gap";
import { formatDate } from "@/lib/format";
import type { TranslationKey, Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { BULK_MOVES, bulkAskTarget } from "@/lib/queue";
import { isAsk, isLive, nextStatuses, reasonKey } from "@/lib/reports/reasons";
import { searchLinksFor, type SearchSiteView } from "@/lib/search-sites";

/**
 * One report row as the administration works it.
 *
 * Shared by the desk, the report queue, which holds the faults, and the request
 * queue, which holds the asks: a season asked for is filed as a report and keeps the
 * report lifecycle, whichever heading it is listed under.
 *
 * The buttons come from the state machine in `src/lib/reports/reasons.ts`, so a
 * move that is not legal is never offered here and is refused by the domain if
 * it arrives anyway from a stale tab.
 *
 * The row also carries the way out to the search pages the administration
 * fetches from, aimed at the place the member pointed at: the season and the
 * episode where there are any, the title alone otherwise.
 */
export async function ReportItem({
  report,
  gap,
  waiting,
  showStatus = true,
  searchSites,
  selectable = false,
}: {
  report: ReportRow;
  /**
   * What a season asked for as a whole lacks in files, read by the page for
   * all its rows at once: see `seasonGaps`.
   */
  gap?: SeasonGap;
  /** Who is waiting on it, by name, the first being whoever reported first. */
  waiting: string[];
  /** Left out where the list shown holds a single status. */
  showStatus?: boolean;
  /** Read once by the page: a row never queries for its own buttons. */
  searchSites: SearchSiteView[];
  /**
   * Carries a box, inside a `QueueSelection`. Only an ask is worked that way,
   * in the request queue: a fault is looked at one at a time.
   */
  selectable?: boolean;
}) {
  const { t, locale } = await getI18n();
  const { media, status } = report;
  const url = `/api/admin/reports/${report.id}`;
  const moves = nextStatuses(status, report.reason, report);
  const where = place(report, t);

  const word = {
    name: "adminNote",
    label: t("admin.reports.note"),
    placeholder: t("admin.reports.notePlaceholder"),
    defaultValue: report.adminNote,
  };
  // Taking a report up is one press, since it can be taken back. What closes
  // it opens on the box: the note is where the outcome is read.
  const move = (
    to: ReportStatus,
    label: TranslationKey,
    silent = false,
  ): RowMove | undefined =>
    moves.includes(to)
      ? {
          label: t(label),
          url,
          body: { status: to },
          done: `${media.title} · ${t(`report.status.${to}` as TranslationKey)}`,
          note: silent ? undefined : word,
        }
      : undefined;

  const accept = move("acknowledged", "admin.reports.acknowledge", true);
  const refuse = move("rejected", "admin.reports.reject");
  const duplicate = move("duplicate", "admin.reports.duplicate");
  // Not while it is open: there the word belongs to taking it up. Closed
  // reports keep it: their note is the outcome, and can be worded better.
  const note: RowMove = {
    label: t(
      report.adminNote ? "admin.reports.editNote" : "admin.reports.addNote",
    ),
    url,
    body: {},
    note: word,
  };
  const menu = accept
    ? [move("acknowledged", "admin.reports.acknowledgeNote"), duplicate]
    : [
        move("in_progress", "admin.reports.start"),
        note,
        duplicate,
        refuse,
        move("open", "admin.reports.reopen", true),
      ];

  return (
    <QueueRow
      select={
        selectable ? (
          <QueueSelectBox
            kind="ask"
            id={report.id}
            title={`${media.title} · ${where}`}
            moves={BULK_MOVES.filter((one) => {
              const target = bulkAskTarget(one);
              return target !== null && moves.includes(target);
            })}
          />
        ) : undefined
      }
      media={media}
      facts={where}
      badge={
        (showStatus && status !== "open") || status === "in_progress" ? (
          <Badge variant={statusVariant(status)}>
            {t(`report.status.${status}` as TranslationKey)}
          </Badge>
        ) : null
      }
      detail={
        /* The gap in files, when there is one to measure: what to fetch
           first, then where the season stands. Otherwise the reason. */
        gap && gap.missing > 0 ? (
          <>
            {t("report.toFetch", { count: gap.missing })}
            {" · "}
            <span className="font-mono text-[0.9em]">{gap.codes}</span>
            <span className="text-muted-foreground">
              {" · "}
              {t("report.heldOf", { held: gap.held, aired: gap.aired })}
            </span>
          </>
        ) : (
          <>
            {t(reasonKey(report))}
            {gap ? (
              <span className="text-muted-foreground">
                {" · "}
                {t("report.onServer", { count: gap.held })}
              </span>
            ) : null}
          </>
        )
      }
      meta={
        <>
          {waiting.length > 0 ? (
            <>
              <WaitingList names={waiting} title={media.title} />
              {" · "}
            </>
          ) : null}
          <time
            dateTime={report.createdAt.toISOString()}
            title={formatDate(report.createdAt, locale)}
          >
            {since(report.createdAt, locale)}
          </time>
          {report.libraryRatingKey ? (
            <span className="font-mono text-xs">
              {" "}
              · {report.libraryRatingKey}
            </span>
          ) : null}
        </>
      }
      note={report.adminNote}
      actions={{
        decide: accept ? { accept, refuse } : undefined,
        close: move(
          "resolved",
          isAsk(report.reason)
            ? "admin.reports.resolveAsk"
            : "admin.reports.resolve",
        ),
        links: isLive(status)
          ? searchLinksFor(searchSites, {
              kind: media.kind,
              title: media.title,
              year: media.year,
              season: report.seasonNumber,
              episode: report.episodeNumber,
            })
          : [],
        menu: menu.filter((one) => one !== undefined),
      }}
    />
  );
}

/** Where the member pointed, in the same words they were given. */
function place(
  { media, seasonNumber, episodeNumber }: ReportRow,
  t: Translator,
) {
  if (media.kind === "movie")
    return [t("common.movie"), media.year].filter(Boolean).join(" · ");
  if (episodeNumber !== null && seasonNumber !== null)
    return `${t("report.season", { number: seasonNumber })} · ${t("report.episode", { number: episodeNumber })}`;
  if (seasonNumber !== null)
    return t("report.season", { number: seasonNumber });
  return t("report.wholeSeries");
}

/** Quiet, whatever it says: an open report has its buttons, and a refusal is not an error. */
function statusVariant(status: ReportStatus) {
  if (status === "rejected" || status === "duplicate")
    return "outline" as const;
  return "secondary" as const;
}
