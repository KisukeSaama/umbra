import type { Metadata } from "next";
import { z } from "zod";

import { AdminArea } from "@/components/admin/area";
import { Composer } from "@/components/admin/announcements/composer";
import { History } from "@/components/admin/announcements/history";
import { Drafts, Live } from "@/components/admin/announcements/live";
import { WriteButton } from "@/components/admin/announcements/write-button";
import { AdminHeading } from "@/components/admin/heading";
import { PageAction } from "@/components/admin/page-action";
import { EmptyNote } from "@/components/empty-note";
import { AnnounceIcon } from "@/components/icons";
import { Pagination } from "@/components/pagination";
import { requireStaffPage } from "@/lib/auth/session";
import { countAccounts } from "@/lib/domain/accounts";
import {
  announcementToEdit,
  countPublishedAnnouncements,
  draftAnnouncements,
  featuredAnnouncement,
  publishedHistory,
} from "@/lib/domain/announcements";
import { activePoll } from "@/lib/domain/polls";
import { reactionRoster } from "@/lib/domain/reactions";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { paginate, parsePage, toSearchParams } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.announcements") }) };
}

/** Notes per page of the history, a few months of a talkative server. */
const PER_PAGE = 12;

/**
 * Everything the administration says, in one place: what members have in front
 * of them now, what waits to go out, and what became of the rest.
 *
 * The composer opens above all of it, at an address of its own (`?write`, or
 * `?edit` with a note), so a page left mid-sentence is found again by going
 * back to it and the list never moves for a form nobody asked for.
 */
export default async function AdminAnnouncementsPage({
  searchParams,
}: PageProps<"/admin/announcements">) {
  await requireStaffPage();
  const { t } = await getI18n();

  const params = toSearchParams(await searchParams);
  const wanted = z.uuid().safeParse(params.get("edit"));
  const total = await countPublishedAnnouncements();
  const page = paginate(total, parsePage(params.get("page")), PER_PAGE);

  const [edited, featured, poll, drafts, sent, members] = await Promise.all([
    wanted.success ? announcementToEdit(wanted.data) : null,
    featuredAnnouncement(),
    activePoll(),
    draftAnnouncements(),
    publishedHistory({ limit: page.perPage, offset: page.offset }),
    countAccounts(),
  ]);
  // Members only ever see the counts; the staff also see who liked, never who
  // disliked.
  const likers = await reactionRoster(sent.map(({ id }) => id));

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
      {/* The history turns its pages on its own, and a note being written is
          alone with its writer: what is live is on the first page. */}
      <AdminArea
        tone="sun"
        // On a phone the name is in the bar, so an area with nothing on it is
        // a strip of orange between the member of staff and the writing.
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
