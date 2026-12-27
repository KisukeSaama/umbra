import type { PageProps } from "@/client/page";
import {
  QueueSelectPage,
  QueueSelectToggle,
  QueueSelection,
} from "@/components/admin/queue-selection";
import { queueHeads, QueueTable } from "@/components/admin/queue-table";
import { QueueToolbar } from "@/components/admin/queue-toolbar";
import { AskItem } from "@/components/admin/report-item";
import { RequestItem } from "@/components/admin/request-item";
import { EmptyNote } from "@/components/empty-note";
import { RequestIcon } from "@/components/icons";
import { AdminTitle } from "@/components/page-title";
import { Pagination } from "@/components/pagination";
import { askedEpisodes, estimate, missingEpisodes, weighs } from "@/lib/desk";
import { formatBytes } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { QUEUE_STAGES, queueHref } from "@/lib/queue";
import type { QueueEntry } from "@/server/pages/admin";

/**
 * Requests, cut by stage and opening on those waiting for a decision.
 *
 * The rows themselves are described in `RequestItem` and `AskItem`, and what
 * each move does in `queue-moves`. Rows can also be ticked and moved together,
 * a page at a time: see `QueueSelection`.
 *
 * A search narrows every stage at once, by title, by member or by note: see
 * `queueSearchFilter`.
 *
 * Films or series can be read alone, which narrows every stage the same way.
 *
 * The queue is read one page at a time. Nothing is dropped off the end: a
 * settled request is what the administration comes back to look up, so it sits
 * under its own stage rather than between two new ones, at an address that can
 * be shared.
 *
 * What is still to decide says what it would take on the disks, from what a
 * film and an episode usually weigh here. A series the tracker has no calendar
 * of is left blank: a page of rows is not worth a provider call each.
 *
 * A season or an episode asked for is listed here too, interleaved with the
 * requests, as it is on the member's follow-up page: it is filed as a report
 * and keeps the report's buttons, but the member asked for it, and listing it
 * with the reports would have the two sides disagreeing about what the same
 * row is.
 */
export default function AdminRequestsPage({
  data,
  search: params,
}: PageProps<"admin/requests">) {
  const { t, locale } = useI18n();
  const { stage, order, search, kind, counts, page, entries, weighed } = data;
  const { waiting, waitingOnAsks, searchSites, gaps, units, lengths } = data;

  const spell = (bytes: number | null) =>
    bytes === null ? null : formatBytes(estimate(bytes), locale);
  const sizeOf = (entry: QueueEntry): string | null | undefined => {
    if (!weighed) return undefined;
    const { media } = entry.kind === "ask" ? entry.ask : entry.request;
    const seasons = lengths.get(media.providerId);
    if (entry.kind === "ask")
      return spell(
        weighs(
          units.episodeBytes,
          askedEpisodes(entry.ask, gaps.get(entry.ask.id)?.missing, seasons),
        ),
      );
    return spell(
      media.kind === "movie"
        ? weighs(units.movieBytes, 1)
        : weighs(units.episodeBytes, missingEpisodes(seasons)),
    );
  };

  const heads = queueHeads(
    {
      title: t("admin.table.title"),
      waiting: t("admin.table.askedBy"),
      since: t("admin.table.since"),
    },
    order,
    stage,
    (next) =>
      queueHref("/admin/requests", params, { stage, order }, { order: next }),
  );

  // An empty queue says so; an empty search or kind keeps its bar, to be
  // changed.
  if (counts.all === 0 && !search && kind === "all") {
    return (
      <>
        <AdminTitle section="admin.nav.requests" />
        <EmptyNote icon={RequestIcon}>{t("common.empty")}</EmptyNote>
      </>
    );
  }

  // Done and everything hold several statuses; the other stages hold one.
  const showStatus = stage === "done" || stage === "all";

  return (
    <QueueSelection>
      <AdminTitle section="admin.nav.requests" />
      <QueueToolbar
        stage={stage}
        order={order}
        search={search}
        kind={kind}
        stages={QUEUE_STAGES}
        counts={counts}
        pathname="/admin/requests"
        params={params}
        select={<QueueSelectToggle />}
        pager={
          <Pagination
            page={page}
            pathname="/admin/requests"
            params={params}
            label={t("pagination.requests")}
            compact
            still
          />
        }
      />

      {entries.length === 0 ? (
        <EmptyNote icon={RequestIcon}>
          {t(
            search
              ? "admin.queue.noMatch"
              : kind === "all"
                ? "admin.queue.emptyStage"
                : "admin.queue.emptyKind",
          )}
        </EmptyNote>
      ) : (
        <div>
          <QueueSelectPage />
          <QueueTable
            selectPage={<QueueSelectPage head />}
            columns={weighed ? "weighed" : "requests"}
            heads={[
              heads.title,
              heads.waiting,
              heads.since,
              ...(weighed ? [t("admin.table.weight")] : []),
            ]}
          >
            {entries.map((entry) =>
              entry.kind === "ask" ? (
                <AskItem
                  key={entry.ask.id}
                  ask={entry.ask}
                  gap={gaps.get(entry.ask.id)}
                  waiting={waitingOnAsks.get(entry.ask.id) ?? []}
                  size={sizeOf(entry)}
                  showStatus={showStatus}
                  searchSites={searchSites}
                />
              ) : (
                <RequestItem
                  key={entry.request.id}
                  request={entry.request}
                  waiting={waiting.get(entry.request.id) ?? []}
                  size={sizeOf(entry)}
                  showStatus={showStatus}
                  searchSites={searchSites}
                />
              ),
            )}
          </QueueTable>
        </div>
      )}

      <Pagination
        page={page}
        pathname="/admin/requests"
        params={params}
        label={t("pagination.requests")}
        still
      />
    </QueueSelection>
  );
}
