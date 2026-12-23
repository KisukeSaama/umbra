import Link from "next/link";
import type { ReactNode } from "react";

import { ago } from "@/components/admin/since";
import { fullOn } from "@/components/admin/storage/full-on";
import { formatPercent } from "@/components/formatting";
import {
  ChevronRightIcon,
  ErrorCircleIcon,
  SyncIcon,
} from "@/components/icons";
import { adminCounts, lastSyncAt } from "@/lib/domain/admin";
import { activePoll } from "@/lib/domain/polls";
import { countRequests } from "@/lib/domain/requests";
import { upcomingEpisodes } from "@/lib/domain/series";
import type { StorageOutlook } from "@/lib/domain/storage";
import {
  airDayParts,
  dayKey,
  formatBytes,
  formatEpisodeCode,
} from "@/lib/format";
import type { Locale, Translator } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { REQUEST_STAGE_STATUSES } from "@/lib/queue";
import { cn } from "@/lib/utils";

/**
 * What the rest of the workspace has to say, beside the work.
 *
 * Four things an answer or a visit may depend on: the room left, what airs this
 * week, what the community is saying, and whether the last pass went through.
 * Each is drawn after what it is and leads to where it is dealt with, and one
 * with nothing to say is not there. Whether the server is up is not among them:
 * if Umbra answered, it is.
 */
export async function Rail({ storage }: { storage: StorageOutlook | null }) {
  const { t, locale } = await getI18n();
  const [counts, postponed, upcoming, poll, synced] = await Promise.all([
    adminCounts(),
    countRequests(REQUEST_STAGE_STATUSES.later),
    upcomingEpisodes(UPCOMING_READ),
    activePoll(),
    lastSyncAt(),
  ]);

  return (
    <div className="grid content-start gap-x-12 gap-y-10 @xl:grid-cols-2 @5xl:grid-cols-3">
      {storage || postponed > 0 ? (
        <Room storage={storage} postponed={postponed} t={t} locale={locale} />
      ) : null}
      <Week episodes={upcoming} t={t} locale={locale} />
      <Community poll={poll} drafts={counts.drafts} t={t} locale={locale} />
      <LastSync
        at={synced}
        failing={counts.failingJobs}
        t={t}
        locale={locale}
      />
    </div>
  );
}

const LINK =
  "focus-visible:ring-ring rounded-md underline-offset-4 outline-none hover:underline focus-visible:ring-3";

function Block({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="umbra-heading-3">
        <Link
          href={href}
          className={cn(
            LINK,
            "flex w-fit items-center gap-1.5 pointer-coarse:min-h-11",
          )}
        >
          {title}
          <ChevronRightIcon
            className="text-muted-foreground size-4"
            aria-hidden
          />
        </Link>
      </h2>
      {children}
    </section>
  );
}

function Room({
  storage,
  postponed,
  t,
  locale,
}: {
  storage: StorageOutlook | null;
  postponed: number;
  t: Translator;
  locale: Locale;
}) {
  const full = fullOn(
    storage?.daysLeft ?? null,
    storage?.recordedAt ?? null,
    locale,
  );
  const alarming = storage?.state === "full";

  return (
    <Block title={t("admin.desk.free")} href="/admin/storage">
      {storage ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span
              className={cn(
                "umbra-figure umbra-figure-1",
                alarming && "text-destructive",
              )}
            >
              {formatBytes(storage.availableBytes, locale)}
            </span>
            <span className="text-muted-foreground text-sm tabular-nums">
              {t("storage.freeOf", {
                total: formatBytes(storage.totalBytes, locale),
              })}
            </span>
          </p>
          <div
            aria-hidden
            className="bg-foreground/12 mt-4 h-1.5 overflow-hidden rounded-full"
          >
            <div
              className={cn(
                "h-full rounded-full",
                alarming ? "bg-destructive" : "bg-foreground/55",
              )}
              style={{ width: `${Math.round(storage.usedRatio * 100)}%` }}
            />
          </div>
        </>
      ) : null}
      {full || postponed > 0 ? (
        <div className="mt-3 space-y-1 text-sm">
          {full ? (
            <p>{t("admin.storage.fullOn", { date: full.said })}</p>
          ) : null}
          {postponed > 0 ? (
            <p>
              <Link
                href="/admin/requests?stage=later"
                className={cn(
                  LINK,
                  "text-muted-foreground hover:text-foreground inline-flex items-center pointer-coarse:min-h-11",
                )}
              >
                {t("admin.desk.postponed", { count: postponed })}
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </Block>
  );
}

/** Read from a week back, so enough of them to reach the week ahead. */
const UPCOMING_READ = 60;
const UPCOMING_SHOWN = 5;
const WEEK_DAYS = 7;

function Week({
  episodes,
  t,
  locale,
}: {
  episodes: Awaited<ReturnType<typeof upcomingEpisodes>>;
  t: Translator;
  locale: Locale;
}) {
  const now = new Date();
  const today = dayKey(now);
  const end = dayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + WEEK_DAYS),
  );
  const coming = episodes
    .flatMap(({ airDate, ...episode }) =>
      airDate && airDate >= today && airDate < end
        ? [{ ...episode, airDate }]
        : [],
    )
    .slice(0, UPCOMING_SHOWN);
  if (coming.length === 0) return null;

  return (
    <Block title={t("admin.desk.week")} href="/admin/series">
      <ol className="mt-2">
        {coming.map((episode, index) => {
          const { weekday, day } = airDayParts(episode.airDate, locale);
          // The day is said once for everything that airs on it.
          const again = coming[index - 1]?.airDate === episode.airDate;
          return (
            <li
              key={`${episode.providerId}:${episode.seasonNumber}:${episode.episodeNumber}`}
              className="flex items-baseline gap-3 py-1 text-sm"
            >
              <time
                dateTime={episode.airDate}
                className="text-muted-foreground w-16 shrink-0 whitespace-nowrap tabular-nums"
              >
                <span className={cn(again && "sr-only")}>
                  {weekday} {day}
                </span>
              </time>
              <span className="min-w-0 flex-1 truncate">
                {episode.seriesTitle}
              </span>
              <span className="text-muted-foreground shrink-0 font-mono text-xs">
                {formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}
              </span>
            </li>
          );
        })}
      </ol>
    </Block>
  );
}

function Community({
  poll,
  drafts,
  t,
  locale,
}: {
  poll: Awaited<ReturnType<typeof activePoll>>;
  drafts: number;
  t: Translator;
  locale: Locale;
}) {
  const leading = poll?.options.reduce((best, option) =>
    option.votes > best.votes ? option : best,
  );

  return (
    <Block title={t("admin.nav.group.community")} href="/admin/announcements">
      {poll ? (
        <div className="mt-2.5">
          <p className="text-sm text-pretty">{poll.question}</p>
          {leading && leading.votes > 0 ? (
            <p className="mt-2 flex items-baseline gap-2.5 text-sm">
              <span className="umbra-figure umbra-figure-3">
                {formatPercent(leading.share, locale)}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">
                {leading.label}
              </span>
              <span className="text-muted-foreground shrink-0">
                {t("poll.votes", { count: poll.totalVotes })}
              </span>
            </p>
          ) : (
            <p className="text-muted-foreground mt-1 text-sm">
              {t("admin.desk.noVotes")}
            </p>
          )}
        </div>
      ) : null}
      <p className="mt-3 flex flex-wrap gap-x-5 text-sm">
        <Link
          href="/admin/announcements"
          className={cn(
            LINK,
            "inline-flex items-center font-medium pointer-coarse:min-h-11",
          )}
        >
          {t("admin.desk.write")}
        </Link>
        {drafts > 0 ? (
          <Link
            href="/admin/announcements"
            className={cn(
              LINK,
              "text-muted-foreground hover:text-foreground inline-flex items-center pointer-coarse:min-h-11",
            )}
          >
            {t("admin.desk.drafts", { count: drafts })}
          </Link>
        ) : null}
      </p>
    </Block>
  );
}

/** One line: when, or what did not go through. */
function LastSync({
  at,
  failing,
  t,
  locale,
}: {
  at: Date | null;
  failing: number;
  t: Translator;
  locale: Locale;
}) {
  if (!at && failing === 0) return null;

  const Glyph = failing > 0 ? ErrorCircleIcon : SyncIcon;
  return (
    <section className="col-span-full">
      <Link
        href="/admin/sync"
        className={cn(
          LINK,
          "flex items-start gap-2 text-sm pointer-coarse:min-h-11",
        )}
      >
        <Glyph
          aria-hidden
          className={cn(
            "mt-1 shrink-0",
            failing > 0 ? "text-destructive" : "text-muted-foreground",
          )}
        />
        <span>
          {failing > 0 ? (
            <span className="text-destructive block font-medium">
              {t("admin.desk.failing", { count: failing })}
            </span>
          ) : null}
          {at ? (
            <span className="text-muted-foreground">
              {t("admin.desk.synced", { when: ago(at, locale) })}
            </span>
          ) : null}
        </span>
      </Link>
    </section>
  );
}
