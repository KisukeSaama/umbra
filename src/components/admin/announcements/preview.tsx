"use client";

import { useMemo } from "react";

import {
  filledOptions,
  hasLink,
  linkReady,
  type NoteDraft,
} from "@/components/admin/announcements/draft";
import {
  FundingNotice,
  NoteEmbed,
  NoteImage,
  NoteLink,
} from "@/components/announcement-parts";
import { PinIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import { PollCard } from "@/components/poll-card";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { PollView } from "@/lib/domain/polls";
import { parseEmbedCode } from "@/lib/embed";
import type { TranslationKey } from "@/lib/i18n";
import { useTranslator } from "@/lib/i18n/client";
import { EMPTY_TALLY } from "@/lib/reactions";
import { bindPunctuation } from "@/lib/typography";

/**
 * The note as members will read it, redrawn at every key.
 *
 * Set from the very pieces the member pages are made of, the question card
 * included, so what is checked here is what goes out rather than an
 * approximation. It is inert: a vote or a link pressed by mistake while
 * writing must do nothing.
 */
export function Preview({
  draft,
  asked,
  daysLeft,
}: {
  draft: NoteDraft;
  /** The question as it stands, once votes have made it final. */
  asked: PollView | null;
  daysLeft: number | null;
}) {
  const t = useTranslator();
  const { parts } = draft;
  const options = filledOptions(draft);
  const embed = parts.embed ? parseEmbedCode(draft.embedCode) : null;

  // The card holds the question it was given until another one comes, so it is
  // only handed a new one when a word of it changed.
  const wording = JSON.stringify([draft.question.trim(), options]);
  const question = useMemo<PollView | null>(() => {
    const [text, labels] = JSON.parse(wording) as [string, string[]];
    if (!text && labels.length === 0) return null;
    return {
      id: "preview",
      question: text,
      active: true,
      closed: false,
      endsAt: null,
      totalVotes: 0,
      memberCount: 0,
      votedOptionId: null,
      options: labels.map((label, index) => ({
        id: String(index),
        label,
        votes: 0,
        share: 0,
      })),
    };
  }, [wording]);
  const poll = asked ?? (parts.poll ? question : null);

  const note: AnnouncementView = {
    id: "preview",
    title: draft.title.trim(),
    content: draft.content,
    category: draft.category,
    publishedAt: null,
    link:
      hasLink(draft) && (linkReady(draft) || draft.category === "funding")
        ? { url: draft.linkUrl.trim(), label: draft.linkLabel.trim() || null }
        : null,
    embed: embed ? { ...embed, ratio: draft.embedRatio } : null,
    image:
      parts.image && draft.image
        ? { ...draft.image, alt: draft.imageAlt.trim() }
        : null,
    featured: parts.feature,
    featuredUntil: null,
    poll: null,
    reactions: EMPTY_TALLY,
  };
  const funding = note.category === "funding";

  return (
    <article inert className="min-w-0">
      {note.image ? (
        <NoteImage
          image={note.image}
          className="ring-foreground/10 mb-6 max-h-72 rounded-xl object-cover ring-1"
        />
      ) : null}
      <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
        {parts.feature ? <PinIcon className="size-3.5" aria-hidden /> : null}
        {t(`news.category.${note.category}` as TranslationKey)}
      </p>
      {note.title ? (
        <h3 className="mt-2 text-[1.75rem] leading-[1.12] font-semibold tracking-[-0.025em] text-balance break-words">
          {bindPunctuation(note.title)}
        </h3>
      ) : (
        // The place of what is not written yet, so the page does not jump
        // when its first word comes.
        <span className="bg-foreground/7 mt-3 block h-7 w-3/5 rounded-md" />
      )}
      {note.content.trim() ? (
        <Markdown
          content={note.content}
          className="mt-4 max-w-[62ch] space-y-4 text-base leading-relaxed text-pretty break-words"
        />
      ) : (
        <span aria-hidden className="mt-5 block space-y-3">
          <span className="bg-foreground/5 block h-3.5 w-full rounded" />
          <span className="bg-foreground/5 block h-3.5 w-4/5 rounded" />
        </span>
      )}
      {note.embed ? (
        <div className="mt-6">
          <NoteEmbed announcement={note} t={t} />
        </div>
      ) : null}
      {note.link ? (
        <div className="mt-6">
          <NoteLink
            announcement={note}
            t={t}
            variant={funding ? "ink" : "outline"}
          />
        </div>
      ) : null}
      {funding ? <FundingNotice t={t} className="mt-4 max-w-[52ch]" /> : null}
      {poll ? (
        <div className="mt-8">
          <PollCard poll={poll} daysLeft={daysLeft} />
        </div>
      ) : null}
    </article>
  );
}
