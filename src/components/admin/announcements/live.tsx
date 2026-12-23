import Link from "next/link";

import { ActionButton } from "@/components/admin/action-button";
import { AdminHeading } from "@/components/admin/heading";
import { ROW_BUTTON, RowActions } from "@/components/admin/row-actions";
import { since } from "@/components/admin/since";
import { daysUntil, formatPercent } from "@/components/formatting";
import { FeaturedNote } from "@/components/home/featured-note";
import { buttonVariants } from "@/components/ui/button";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { StaffAnnouncement } from "@/lib/domain/announcements";
import type { PollView } from "@/lib/domain/polls";
import { formatDate } from "@/lib/format";
import type { TranslationKey } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/**
 * What stands in front of members at this moment, on the orange of the page.
 *
 * The featured note is the very sheet of the home page, so what is checked here
 * is what they see. The question shows its results, which members only see once
 * they have answered.
 */
export async function Live({
  featured,
  poll,
  editHref,
}: {
  featured: AnnouncementView | null;
  poll: PollView | null;
  editHref: (id: string) => string;
}) {
  const { t, locale } = await getI18n();
  if (!featured && !poll)
    return (
      <p className="font-heading max-w-[20ch] text-4xl leading-[1.05] text-balance sm:text-5xl">
        {t("admin.announcements.nothingLive")}
      </p>
    );

  return (
    <div className="space-y-10">
      {featured ? (
        <section aria-labelledby="front-heading">
          <AdminHeading
            id="front-heading"
            title={t("admin.announcements.front")}
            aside={
              <>
                {featured.featuredUntil ? (
                  <span>
                    {t("admin.announcements.feature.badgeUntil", {
                      date: formatDate(featured.featuredUntil, locale),
                    })}
                  </span>
                ) : null}
                <RowActions
                  title={featured.title}
                  open={{
                    href: editHref(featured.id),
                    label: t("admin.announcements.editAction"),
                  }}
                  menu={[
                    {
                      label: t("admin.announcements.feature.unpin"),
                      url: `/api/admin/announcements/${featured.id}`,
                      body: { featured: null },
                    },
                  ]}
                />
              </>
            }
          />
          <FeaturedNote announcement={featured} />
        </section>
      ) : null}
      {poll ? <OpenQuestion poll={poll} /> : null}
    </div>
  );
}

/** Written and not sent yet: one press from going out. */
export async function Drafts({
  drafts,
  editHref,
}: {
  drafts: StaffAnnouncement[];
  editHref: (id: string) => string;
}) {
  const { t, locale } = await getI18n();
  return (
    <section aria-labelledby="drafts-heading">
      <AdminHeading
        id="drafts-heading"
        title={t("admin.announcements.drafts")}
        count={drafts.length}
      />
      <ul className="divide-border/70 border-border/70 divide-y border-y">
        {drafts.map((draft) => (
          <li
            key={draft.id}
            className="flex flex-wrap items-center gap-x-2 gap-y-2 py-3.5 transition-opacity data-leaving:opacity-40"
          >
            <div className="min-w-0 flex-1 basis-52">
              <p className="text-base font-medium text-pretty">{draft.title}</p>
              <p className="text-muted-foreground text-sm">
                {t(`news.category.${draft.category}` as TranslationKey)}
                {" · "}
                {since(draft.createdAt, locale)}
              </p>
            </div>
            <div className="flex items-center gap-2 max-sm:w-full">
              <ActionButton
                url={`/api/admin/announcements/${draft.id}`}
                body={{ published: true }}
                size="sm"
                className={cn(ROW_BUTTON, "px-4")}
              >
                {t("admin.announcements.publish")}
              </ActionButton>
              <Link
                href={editHref(draft.id)}
                className={cn(
                  buttonVariants({ size: "sm", variant: "ghost" }),
                  ROW_BUTTON,
                )}
              >
                {t("admin.announcements.resumeDraft")}
              </Link>
              <RowActions
                title={draft.title}
                menu={[
                  {
                    label: t("common.delete"),
                    url: `/api/admin/announcements/${draft.id}`,
                    method: "DELETE",
                    confirm: t("common.confirmDelete"),
                  },
                ]}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The question members are being asked, with the answers so far. */
async function OpenQuestion({ poll }: { poll: PollView }) {
  const { t, locale } = await getI18n();
  const days = daysUntil(poll.endsAt);
  const most = Math.max(...poll.options.map((option) => option.votes));

  return (
    <section
      aria-labelledby="question-heading"
      className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
    >
      <div>
        <p className="text-sm font-medium">
          {t("admin.announcements.question")}
          {days !== null ? (
            <span
              title={poll.endsAt ? formatDate(poll.endsAt, locale) : undefined}
            >
              {" · "}
              {days <= 1
                ? t("poll.endsToday")
                : t("poll.daysLeft", { count: days })}
            </span>
          ) : null}
        </p>
        <h2
          id="question-heading"
          className="font-heading mt-1.5 text-[1.75rem] leading-[1.1] text-balance sm:text-4xl"
        >
          {poll.question}
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <ActionButton
            url={`/api/admin/polls/${poll.id}`}
            body={{ active: false }}
            size="sm"
            variant="ghost"
            className={ROW_BUTTON}
          >
            {t("admin.polls.deactivate")}
          </ActionButton>
          <p className="text-sm tabular-nums">
            {t("poll.votesOfMembers", {
              count: poll.totalVotes,
              members: poll.memberCount,
            })}
          </p>
        </div>
      </div>
      <ul className="space-y-4">
        {poll.options.map((option) => {
          const ahead = option.votes > 0 && option.votes === most;
          return (
            <li key={option.id}>
              <p className="flex items-baseline justify-between gap-4 text-base">
                <span className={cn("min-w-0", ahead && "font-semibold")}>
                  {option.label}
                </span>
                {/* The count with the share: a share alone hides whether two
                    people or forty made that split. */}
                <span className="shrink-0 tabular-nums">
                  {option.votes}
                  <span className="ml-2 inline-block w-14 text-right font-semibold">
                    {formatPercent(option.share, locale)}
                  </span>
                </span>
              </p>
              <span
                aria-hidden
                className="bg-foreground/12 mt-1.5 block h-3 overflow-hidden rounded-full"
              >
                <span
                  className={cn(
                    "block h-full rounded-full",
                    ahead ? "bg-foreground" : "bg-foreground/45",
                  )}
                  style={{ width: `${Math.round(option.share * 100)}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
