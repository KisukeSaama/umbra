import Link from "next/link";
import type { ReactNode } from "react";

import { ChevronRightIcon } from "@/components/icons";
import { FeaturedNote } from "@/components/home/featured-note";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { PollView } from "@/lib/domain/polls";
import { getTranslator } from "@/lib/i18n/server";
import { bindPunctuation } from "@/lib/typography";

/** Where the question can be answered, further down the same page. */
export const POLL_ANCHOR = "poll";

/**
 * What the server has to say, first thing on the home page.
 *
 * One note is told, with the thing to press; what else is going on is a line
 * each under it: the question still waiting for this member's answer, then the
 * latest of the other notes. Three things at most, so all of it is read.
 */
export async function NewsCard({
  note,
  other,
  question,
}: {
  note: AnnouncementView;
  other: AnnouncementView | null;
  /** The open question, while this member has not answered it. */
  question: PollView | null;
}) {
  const t = await getTranslator();

  return (
    <FeaturedNote
      announcement={note}
      header={
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 className="umbra-heading-3">{t("nav.news")}</h2>
          <Link
            href="/news"
            className="focus-visible:ring-ring/50 rounded-md text-sm underline underline-offset-4 outline-none focus-visible:ring-3 pointer-coarse:py-2"
          >
            {t("home.seeAll")}
          </Link>
        </div>
      }
      footer={
        question || other ? (
          <ul className="border-foreground/15 mt-auto border-t py-1.5">
            {question ? (
              <Line href={`#${POLL_ANCHOR}`} label={t("section.poll")}>
                {bindPunctuation(question.question)}
              </Line>
            ) : null}
            {other ? (
              <Line href={`/news#${other.id}`} label={t("news.also")}>
                {bindPunctuation(other.title)}
              </Line>
            ) : null}
          </ul>
        ) : null
      }
    />
  );
}

function Line({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group focus-visible:ring-ring/50 flex min-h-11 items-center gap-3 rounded-md text-sm outline-none focus-visible:ring-3"
      >
        <span className="text-primary shrink-0 font-medium">{label}</span>
        <span className="min-w-0 flex-1 truncate group-hover:underline">
          {children}
        </span>
        <ChevronRightIcon
          className="text-muted-foreground size-4 shrink-0"
          aria-hidden
        />
      </Link>
    </li>
  );
}
