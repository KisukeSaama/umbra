import type { PageProps } from "@/client/page";
import { queueHeads, QueueTable } from "@/components/admin/queue-table";
import { QueueToolbar } from "@/components/admin/queue-toolbar";
import { ReportItem } from "@/components/admin/report-item";
import { EmptyNote } from "@/components/empty-note";
import { FlagIcon } from "@/components/icons";
import { AdminTitle } from "@/components/page-title";
import { Pagination } from "@/components/pagination";
import { useI18n } from "@/lib/i18n/client";
import { REPORT_QUEUE_STAGES, queueHref } from "@/lib/queue";

/**
 * What members have said is wrong, cut by stage and opening on those nobody
 * has taken up yet.
 *
 * Faults only: a season or an episode asked for is filed as a report but was a
 * request from the member's side, and it is listed with the requests, as it is
 * on their follow-up page.
 *
 * Taking up a report about a series is also what starts tracking it, which is
 * what lets the sync close it by itself later.
 *
 * A row is one title, place and reason, however many members pointed at it:
 * the row names the first of them and how many others, the whole list one
 * press away.
 *
 * Every move may carry a word for the members waiting on it, which reaches them
 * in their notification and on their follow-up page. Unlike a request, a report
 * keeps that word when it closes: it is where the outcome is read. There is one
 * note per report and never a thread, so writing a new one from the same dialog
 * replaces the one that was there.
 *
 * A search narrows every stage at once, by title, by member or by note: see
 * `queueSearchFilter`.
 *
 * The queue is read one page at a time, so a year of settled reports is not one
 * screen carrying a thousand rows and their buttons.
 */
export default function AdminReportsPage({
  data,
  search: params,
}: PageProps<"admin/reports">) {
  const { t } = useI18n();
  const { stage, order, search, counts, page, reports } = data;
  const { waiting, searchSites } = data;

  const heads = queueHeads(
    {
      title: t("admin.table.title"),
      waiting: t("admin.table.reportedBy"),
      since: t("admin.table.since"),
    },
    order,
    stage,
    (next) =>
      queueHref("/admin/reports", params, { stage, order }, { order: next }),
  );

  // An empty queue says so; an empty search keeps its box, to be changed.
  if (counts.all === 0 && !search)
    return (
      <>
        <AdminTitle section="admin.nav.reports" />
        <EmptyNote icon={FlagIcon}>{t("admin.reports.none")}</EmptyNote>
      </>
    );

  return (
    <>
      <AdminTitle section="admin.nav.reports" />
      <QueueToolbar
        stage={stage}
        order={order}
        search={search}
        stages={REPORT_QUEUE_STAGES}
        counts={counts}
        pathname="/admin/reports"
        params={params}
        pager={
          <Pagination
            page={page}
            pathname="/admin/reports"
            params={params}
            label={t("pagination.reports")}
            compact
            still
          />
        }
      />

      {reports.length === 0 ? (
        <EmptyNote icon={FlagIcon}>
          {t(search ? "admin.queue.noMatch" : "admin.queue.emptyStage")}
        </EmptyNote>
      ) : (
        <QueueTable
          columns="reports"
          heads={[
            t("admin.table.fault"),
            heads.title,
            heads.waiting,
            heads.since,
          ]}
        >
          {reports.map((report) => (
            <ReportItem
              key={report.id}
              report={report}
              waiting={waiting.get(report.id) ?? []}
              showStatus={stage === "done" || stage === "all"}
              searchSites={searchSites}
            />
          ))}
        </QueueTable>
      )}

      <Pagination
        page={page}
        pathname="/admin/reports"
        params={params}
        label={t("pagination.reports")}
        still
      />
    </>
  );
}
