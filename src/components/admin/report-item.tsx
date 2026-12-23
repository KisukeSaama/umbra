import { place, reportMoves } from "@/components/admin/queue-moves";
import { QueueSelectBox } from "@/components/admin/queue-selection";
import { QueueTableRow, TitleLink } from "@/components/admin/queue-table";
import { Badge } from "@/components/ui/badge";
import type { ReportStatus } from "@/lib/db/schema";
import type { ReportRow } from "@/lib/domain/reports";
import type { SeasonGap } from "@/lib/domain/season-gap";
import type { TranslationKey, Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { BULK_MOVES, bulkAskTarget } from "@/lib/queue";
import { nextStatuses, reasonKey } from "@/lib/reports/reasons";
import type { SearchSiteView } from "@/lib/search-sites";

/**
 * A season or an episode asked for, in the request queue.
 *
 * It is filed as a report and keeps the report lifecycle, but the member asked
 * for it, so it reads as the requests around it do: the title first, then what
 * is wanted of it.
 */
export async function AskItem({
  ask,
  gap,
  waiting,
  size,
  showStatus,
  searchSites,
}: {
  ask: ReportRow;
  /**
   * What a season asked for as a whole lacks in files, read by the page for
   * all its rows at once: see `seasonGaps`.
   */
  gap?: SeasonGap;
  /** Who is waiting on it, by name, the first being whoever asked first. */
  waiting: string[];
  size?: string | null;
  /** Left out where the list shown holds a single status. */
  showStatus: boolean;
  /** Read once by the page: a row never queries for its own buttons. */
  searchSites: SearchSiteView[];
}) {
  const { t } = await getI18n();
  const { media, status } = ask;
  const where = place(ask, t);
  const moves = nextStatuses(status, ask.reason, ask);
  const { decide, close, links, menu } = reportMoves(ask, searchSites, t);

  return (
    <QueueTableRow
      select={
        <QueueSelectBox
          kind="ask"
          id={ask.id}
          title={`${media.title} · ${where}`}
          moves={BULK_MOVES.filter((one) => {
            const target = bulkAskTarget(one);
            return target !== null && moves.includes(target);
          })}
        />
      }
      media={media}
      main={
        <>
          <p className="line-clamp-2 text-base leading-snug font-medium">
            <TitleLink media={media} />
          </p>
          <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
            <span>
              {where} · {wanted(ask, gap, t)}
            </span>
            <StatusBadge status={status} shown={showStatus} />
          </p>
        </>
      }
      waiting={waiting}
      createdAt={ask.createdAt}
      size={size}
      note={ask.adminNote}
      actions={{ decide, close, links, menu }}
    />
  );
}

/**
 * What an ask comes to: the files to fetch when they can be counted, then
 * where the season stands, and the reason as the member gave it otherwise.
 */
export function wanted(
  ask: ReportRow,
  gap: SeasonGap | undefined,
  t: Translator,
) {
  if (gap && gap.missing > 0)
    return (
      <span title={t("report.heldOf", { held: gap.held, aired: gap.aired })}>
        {t("report.toFetch", { count: gap.missing })}{" "}
        <span className="font-mono text-[0.9em]">{gap.codes}</span>
      </span>
    );
  return [
    t(reasonKey(ask)),
    gap ? t("report.onServer", { count: gap.held }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * One fault in the report queue.
 *
 * What is worked is the fault, so that is what the row says first and largest;
 * which title it is on comes second, in its own column.
 */
export async function ReportItem({
  report,
  waiting,
  showStatus,
  searchSites,
}: {
  report: ReportRow;
  /** Who is waiting on it, by name, the first being whoever reported first. */
  waiting: string[];
  /** Left out where the list shown holds a single status. */
  showStatus: boolean;
  /** Read once by the page: a row never queries for its own buttons. */
  searchSites: SearchSiteView[];
}) {
  const { t } = await getI18n();
  const { media, status } = report;
  const { decide, close, links, menu } = reportMoves(report, searchSites, t);

  return (
    <QueueTableRow
      media={media}
      main={
        <p className="flex flex-wrap items-center gap-x-2.5 text-base leading-snug font-medium">
          {t(reasonKey(report))}
          <StatusBadge status={status} shown={showStatus} />
        </p>
      }
      facts={
        /* The key is how the entry is found on the media server itself. */
        <span
          role="cell"
          title={report.libraryRatingKey ?? undefined}
          className="min-w-0 max-xl:basis-full max-xl:after:hidden"
        >
          <TitleLink media={media} className="text-foreground" />
          <span className="xl:hidden"> · </span>
          <span className="xl:block">{place(report, t)}</span>
        </span>
      }
      waiting={waiting}
      createdAt={report.createdAt}
      note={report.adminNote}
      actions={{ decide, close, links, menu }}
    />
  );
}

/** Being worked on is worth saying anywhere; the rest only where it varies. */
function StatusBadge({
  status,
  shown,
}: {
  status: ReportStatus;
  shown: boolean;
}) {
  if (status !== "in_progress" && (!shown || status === "open")) return null;
  return <StatusLabel status={status} />;
}

/**
 * Quiet, whatever it says: an open report has its buttons, and a refusal is not
 * an error.
 */
async function StatusLabel({ status }: { status: ReportStatus }) {
  const { t } = await getI18n();
  return (
    <Badge
      variant={
        status === "rejected" || status === "duplicate"
          ? "outline"
          : "secondary"
      }
    >
      {t(`report.status.${status}` as TranslationKey)}
    </Badge>
  );
}
