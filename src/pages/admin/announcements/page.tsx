import type { PageProps } from "@/client/page";
import { AdminArea } from "@/components/admin/area";
import { Composer } from "@/components/admin/announcements/composer";
import { History } from "@/components/admin/announcements/history";
import { Drafts, Live } from "@/components/admin/announcements/live";
import { WriteButton } from "@/components/admin/announcements/write-button";
import { AdminHeading } from "@/components/admin/heading";
import { PageAction } from "@/components/admin/page-action";
import { EmptyNote } from "@/components/empty-note";
import { AnnounceIcon } from "@/components/icons";
import { AdminTitle } from "@/components/page-title";
import { Pagination } from "@/components/pagination";
import { useI18n } from "@/lib/i18n/client";

/**
 * Everything the administration says, in one place: what members have in front
 * of them now, what waits to go out, and what became of the rest.
 *
 * The composer opens above all of it, at an address of its own (`?write`, or
 * `?edit` with a note), so a page left mid-sentence is found again by going
 * back to it and the list never moves for a form nobody asked for.
 */
export default function AdminAnnouncementsPage({
  data,
  search: params,
}: PageProps<"admin/announcements">) {
  const { t } = useI18n();
  const { total, page, edited, featured, poll, drafts, sent } = data;
  const { members, likers } = data;

  const composing = edited !== null || params.has("write");
  const here = new URLSearchParams(params);
  here.delete("edit");
  here.delete("write");
  const href = (extra?: [string, string]) => {
    const next = new URLSearchParams(here);
    if (extra) next.set(...extra);
    return `/admin/announcements${next.size ? `?${next}` : ""}`;
  };
  const editHref = (id: string) => href(["edit", id]);

  return (
    <>
      <AdminTitle section="admin.nav.announcements" />
      {/* The history turns its pages on its own, and a note being written is
          alone with its writer: what is live is on the first page. */}
      <AdminArea
        tone="sun"
        // On a phone the name is in the bar, so an area with nothing on it is
        // an empty strip between the member of staff and the writing.
        className={composing ? "max-lg:hidden" : undefined}
      >
        {composing ? null : (
          <PageAction>
            <WriteButton href={href(["write", "1"])} />
          </PageAction>
        )}
        {composing || page.page > 1 ? null : (
          <Live featured={featured} poll={poll} editHref={editHref} />
        )}
      </AdminArea>

      {composing ? (
        <Composer
          editing={edited}
          asking={poll?.question ?? null}
          closeHref={href()}
        />
      ) : null}

      {drafts.length > 0 && page.page === 1 ? (
        <div className="pb-6">
          <Drafts drafts={drafts} editHref={editHref} />
        </div>
      ) : null}

      {total > 0 ? (
        <section aria-labelledby="history-heading">
          <AdminHeading
            id="history-heading"
            title={t("admin.announcements.history")}
            count={total}
          />
          <History
            notes={sent}
            members={members}
            likers={likers}
            editHref={editHref}
          />
          <Pagination
            page={page}
            pathname="/admin/announcements"
            params={here}
            label={t("pagination.announcements")}
          />
        </section>
      ) : drafts.length === 0 && !composing ? (
        <EmptyNote icon={AnnounceIcon}>{t("news.none")}</EmptyNote>
      ) : null}
    </>
  );
}
