import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/admin/action-button";
import { AnnouncementForm } from "@/components/admin/announcement-form";
import { LikersDialog } from "@/components/admin/likers-dialog";
import { RowActions } from "@/components/admin/row-actions";
import { formatPercent } from "@/components/formatting";
import {
  ChevronDownIcon,
  ExternalLinkIcon,
  ImageIcon,
  PinIcon,
  PollIcon,
  ThumbsDownIcon,
} from "@/components/icons";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { isFeaturedNow } from "@/lib/announcements";
import { requireStaffPage } from "@/lib/auth/session";
import {
  countAllAnnouncements,
  listAllAnnouncements,
} from "@/lib/domain/announcements";
import { reactionRoster } from "@/lib/domain/reactions";
import { formatDate } from "@/lib/format";
import { plainText } from "@/lib/markdown";
import type { Locale, TranslationKey, Translator } from "@/lib/i18n";
import { getI18n, getTranslator } from "@/lib/i18n/server";
import { paginate, parsePage, toSearchParams } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("meta.admin", { section: t("admin.nav.announcements") }) };
}

/** Notes per page, the same handful the feed on /news shows. */
const PER_PAGE = 10;

/**
 * Everything the administration says, in one place.
 *
 * Polls used to be a section of their own, which meant two composers, two
 * lists and a community reading two feeds for what is one act: telling people
 * something. A question is now a block on the note that carries it, and this
 * page is the whole of it, drafts included.
 *
 * Under it the register, drafts first since they are waiting on somebody, then
 * the last note out at the top. It is read one page at a time: it only ever
 * grows, and every row carries the buttons that publish, feature and delete.
 */
export default async function AdminAnnouncementsPage({
  searchParams,
}: PageProps<"/admin/announcements">) {
  await requireStaffPage();
  const { t, locale } = await getI18n();

  const params = toSearchParams(await searchParams);
  const total = await countAllAnnouncements();
  const page = paginate(total, parsePage(params.get("page")), PER_PAGE);
  const announcements = await listAllAnnouncements({
    limit: page.perPage,
    offset: page.offset,
  });
  // Members only ever see the counts; the staff also see who liked, never who
  // disliked.
  const roster = await reactionRoster(announcements.map(({ id }) => id));

  // Editing is the composer at the top, filled in, for a note of this page.
  const edited = announcements.find(({ id }) => id === params.get("edit"));
  const here = new URLSearchParams(params);
  here.delete("edit");
  const back = `/admin/announcements${here.size ? `?${here}` : ""}`;
  const editHref = (id: string) => {
    const next = new URLSearchParams(here);
    next.set("edit", id);
    return `/admin/announcements?${next}`;
  };

  return (
    <>
      {edited ? (
        <AnnouncementForm key={edited.id} editing={edited} cancelHref={back} />
      ) : (
        <AnnouncementForm />
      )}

      {total === 0 ? (
        <p className="text-muted-foreground text-base">{t("news.none")}</p>
      ) : (
        <ul className="divide-border/70 border-border/70 mt-10 divide-y border-y">
          {announcements.map((announcement) => (
            <Note
              key={announcement.id}
              announcement={announcement}
              likers={roster.get(announcement.id) ?? []}
              editHref={editHref(announcement.id)}
              t={t}
              locale={locale}
            />
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        pathname="/admin/announcements"
        params={params}
        label={t("pagination.announcements")}
      />
    </>
  );
}

/**
 * One note in the register: what it is called, when it went out and how it was
 * met, on two lines. It is read as published on /news, so the body is only
 * recalled here, without its marks. A state that is the ordinary one, published
 * and not featured, is not said.
 */
function Note({
  announcement,
  likers,
  editHref,
  t,
  locale,
}: {
  announcement: Awaited<ReturnType<typeof listAllAnnouncements>>[number];
  likers: string[];
  editHref: string;
  t: Translator;
  locale: Locale;
}) {
  const { id, title, published, poll, link, embed, image } = announcement;
  const { likes, dislikes } = announcement.reactions;
  const featuredNow = isFeaturedNow(announcement);
  const url = `/api/admin/announcements/${id}`;

  const menu = [
    ...(published
      ? [
          {
            label: featuredNow
              ? t("admin.announcements.feature.unpin")
              : t("admin.announcements.feature.pin"),
            url,
            body: { featured: featuredNow ? null : { until: null } },
          },
        ]
      : []),
    ...(poll
      ? [
          {
            label: poll.active
              ? t("admin.polls.deactivate")
              : t("admin.polls.activate"),
            url: `/api/admin/polls/${poll.id}`,
            body: { active: !poll.active },
          },
        ]
      : []),
    {
      label: t("common.delete"),
      url,
      method: "DELETE" as const,
      confirm: t("common.confirmDelete"),
    },
  ];

  return (
    <li className="py-3 transition-opacity data-leaving:opacity-40">
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-medium">
            <span className="min-w-0 break-words">{title}</span>
            {image ? (
              <span title={image.alt} className="text-muted-foreground">
                <ImageIcon />
                <span className="sr-only">
                  {t("admin.announcements.image")}
                </span>
              </span>
            ) : null}
            {published ? null : <Badge>{t("admin.announcements.draft")}</Badge>}
            {announcement.featured ? (
              <Badge variant={featuredNow ? "secondary" : "outline"}>
                <PinIcon />
                {!featuredNow
                  ? t("admin.announcements.feature.ended")
                  : announcement.featuredUntil
                    ? t("admin.announcements.feature.badgeUntil", {
                        date: formatDate(announcement.featuredUntil, locale),
                      })
                    : t("admin.announcements.feature.badge")}
              </Badge>
            ) : null}
          </p>
          <p className="text-muted-foreground truncate text-sm">
            {[
              formatDate(
                announcement.publishedAt ?? announcement.createdAt,
                locale,
              ),
              t(`news.category.${announcement.category}` as TranslationKey),
              plainText(announcement.content),
            ].join(" · ")}
          </p>
        </div>

        {published ? null : (
          <ActionButton
            url={url}
            body={{ published: true }}
            size="sm"
            className="pointer-coarse:h-11"
          >
            {t("admin.announcements.publish")}
          </ActionButton>
        )}
        <Link
          href={editHref}
          className={cn(
            buttonVariants({ size: "sm", variant: "ghost" }),
            "max-sm:hidden pointer-coarse:h-11",
          )}
        >
          {t("admin.announcements.editAction")}
        </Link>
        {/* On a phone the title takes the width, and the menu is the way in. */}
        <RowActions
          title={title}
          open={{ href: editHref, label: t("admin.announcements.editAction") }}
          menu={menu}
        />
      </div>

      <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 empty:hidden">
        {poll ? (
          <details className="group/poll open:basis-full">
            <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md text-sm outline-none focus-visible:ring-3 pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
              <PollIcon className="shrink-0" />
              {t("poll.votes", { count: poll.totalVotes })}
              {poll.closed ? ` · ${t("admin.polls.closed")}` : ""}
              <ChevronDownIcon className="size-3 transition-transform group-open/poll:rotate-180" />
            </summary>
            <div className="mt-2 max-w-xl space-y-1.5 pb-1">
              <p className="text-sm font-medium">{poll.question}</p>
              {poll.options.map((option) => (
                <div
                  key={option.id}
                  className="flex items-center gap-3 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {option.label}
                  </span>
                  <span className="bg-foreground/8 h-1.5 w-24 shrink-0 overflow-hidden rounded-full sm:w-40">
                    <span
                      className="bg-foreground/45 block h-full rounded-full"
                      style={{ width: `${Math.round(option.share * 100)}%` }}
                    />
                  </span>
                  {/* The count first: a share alone hides whether two people or
                    forty made that split. */}
                  <span className="w-8 shrink-0 text-right tabular-nums">
                    {option.votes}
                  </span>
                  <span className="text-muted-foreground w-12 shrink-0 text-right tabular-nums">
                    {formatPercent(option.share, locale)}
                  </span>
                </div>
              ))}
            </div>
          </details>
        ) : null}
        {likes + dislikes > 0 ? (
          <span className="flex items-center gap-1.5">
            <LikersDialog title={title} likes={likes} names={likers} />
            <Badge variant="outline" title={t("admin.announcements.dislikes")}>
              <ThumbsDownIcon />
              {dislikes}
            </Badge>
          </span>
        ) : null}
        {link ? (
          <OutLink href={link.url} label={link.label ?? link.url} />
        ) : null}
        {embed ? (
          <OutLink href={embed.url} label={embed.title ?? embed.url} />
        ) : null}
      </div>
    </li>
  );
}

/** Where a note leads, or the page set inside it. */
function OutLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="hover:text-foreground focus-visible:ring-ring/50 inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md text-sm transition-colors outline-none focus-visible:ring-3 pointer-coarse:min-h-11"
    >
      <ExternalLinkIcon className="shrink-0" />
      <span className="truncate">{label}</span>
    </a>
  );
}
