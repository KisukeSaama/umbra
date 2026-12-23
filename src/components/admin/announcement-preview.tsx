"use client";

import {
  FundingNotice,
  NoteEmbed,
  NoteImage,
  NoteLink,
} from "@/components/announcement-parts";
import { Markdown } from "@/components/markdown";
import type { AnnouncementView } from "@/lib/domain/announcements";
import type { TranslationKey } from "@/lib/i18n";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The note as members will read it.
 *
 * Set from the very pieces the feed is made of, at the size and measure it
 * sets them, so what is checked here is what goes out rather than an
 * approximation. The thumbs and the votes are left out: there is nobody to
 * press them yet.
 */
export function AnnouncementPreview({
  note,
  question,
}: {
  note: AnnouncementView;
  question: { question: string; options: string[] } | null;
}) {
  const t = useTranslator();
  return (
    <article
      className={cn(
        "grid gap-x-12 gap-y-6",
        note.image && "lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start",
      )}
    >
      <div className="min-w-0">
        <p className="text-muted-foreground text-sm">
          {t(`news.category.${note.category}` as TranslationKey)}
        </p>
        <h3 className="mt-1 text-xl leading-snug font-semibold tracking-tight text-balance">
          {note.title || t("common.title")}
        </h3>
        {note.content.trim() ? (
          <Markdown
            content={note.content}
            className="mt-2 max-w-[62ch] space-y-4 text-base leading-relaxed text-pretty"
          />
        ) : null}
        {note.embed ? (
          <div className="mt-6">
            <NoteEmbed announcement={note} t={t} />
          </div>
        ) : null}
        {note.category === "funding" ? (
          <FundingNotice t={t} className="mt-4 max-w-[62ch]" />
        ) : null}
        {note.link ? (
          <div className="mt-4">
            <NoteLink announcement={note} t={t} variant="outline" />
          </div>
        ) : null}
        {question ? (
          <div className="mt-6 max-w-[62ch] space-y-3">
            <p className="text-base font-medium">{question.question}</p>
            <ul className="space-y-2">
              {question.options.map((option, index) => (
                <li
                  key={index}
                  className="border-border rounded-lg border px-3.5 py-2.5 text-base"
                >
                  {option}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {note.image ? (
        <NoteImage
          image={note.image}
          className="ring-foreground/10 max-h-96 rounded-xl object-cover ring-1"
        />
      ) : null}
    </article>
  );
}
