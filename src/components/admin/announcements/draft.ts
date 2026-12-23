import type { AnnouncementCategory, EmbedRatio } from "@/lib/announcements";
import type { StaffAnnouncement } from "@/lib/domain/announcements";
import { embedCodeOf, parseEmbedCode } from "@/lib/embed";
import type { TranslationKey } from "@/lib/i18n";

/**
 * A note while it is being written, and where it waits when its writer leaves.
 *
 * One flat object rather than twenty states, so the whole of it can be put
 * aside in the browser on every change and taken back as it was. It is kept in
 * local storage, on the device it was typed on: nothing about an unfinished
 * note concerns the server.
 */

/** What can be hung on a note, in the order it is most often wanted. */
export const PARTS = ["image", "link", "poll", "embed", "feature"] as const;
export type Part = (typeof PARTS)[number];

/** A picture the upload route kept, as the composer shows and sends it. */
export type UploadedImage = {
  key: string;
  url: string;
  width: number;
  height: number;
};

export type NoteDraft = {
  title: string;
  content: string;
  category: AnnouncementCategory;
  /** Closing a part keeps what it held, in case it was a slip. */
  parts: Record<Part, boolean>;
  linkUrl: string;
  linkLabel: string;
  embedCode: string;
  embedRatio: EmbedRatio;
  image: UploadedImage | null;
  imageAlt: string;
  featureUntil: string;
  question: string;
  options: string[];
  pollUntil: string;
};

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;

/** The note to start from: an empty page, or the one being corrected. */
export function draftOf(note: StaffAnnouncement | null): NoteDraft {
  return {
    title: note?.title ?? "",
    content: note?.content ?? "",
    category: note?.category ?? "information",
    parts: {
      image: Boolean(note?.image),
      link: Boolean(note?.link),
      poll: Boolean(note?.poll),
      embed: Boolean(note?.embed),
      feature: Boolean(note?.featured),
    },
    linkUrl: note?.link?.url ?? "",
    linkLabel: note?.link?.label ?? "",
    embedCode: note?.embed ? embedCodeOf(note.embed.url, note.embed.title) : "",
    embedRatio: note?.embed?.ratio ?? "wide",
    image: note?.image
      ? {
          key: note.image.key,
          url: note.image.url,
          width: note.image.width,
          height: note.image.height,
        }
      : null,
    imageAlt: note?.image?.alt ?? "",
    featureUntil: dateField(note?.featuredUntil ?? null),
    question: note?.poll?.question ?? "",
    options: note?.poll?.options.map(({ label }) => label) ?? ["", ""],
    pollUntil: dateField(note?.poll?.endsAt ?? null),
  };
}

/** A fundraiser is a note pointing at its page: the link is not optional. */
export function hasLink(draft: NoteDraft): boolean {
  return draft.parts.link || draft.category === "funding";
}

export function linkReady(draft: NoteDraft): boolean {
  return /^https?:\/\/\S+$/.test(draft.linkUrl.trim());
}

export function filledOptions(draft: NoteDraft): string[] {
  return draft.options.map((option) => option.trim()).filter(Boolean);
}

/** `yyyy-mm-dd` in the reader's own calendar, what a date field holds. */
export function dateField(date: Date | null): string {
  if (!date) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The last moment of the day picked, where the person picking it lives. */
export function endOfDay(field: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(field)) return null;
  const date = new Date(`${field}T23:59:59`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * The first thing still missing before the note can go, in the order the form
 * reads, or null. A dead button that does not say why is a riddle.
 */
export function missing(
  draft: NoteDraft,
  /** Today as a date field, and whether the question can still be changed. */
  { today, asks }: { today: string; asks: boolean },
): TranslationKey | null {
  const { parts } = draft;
  const passed = (field: string) => field !== "" && field < today;

  if (draft.title.trim().length < 2) return "admin.announcements.missing.title";
  if (draft.content.trim().length < 2)
    return "admin.announcements.missing.content";
  if (parts.image && (!draft.image || draft.imageAlt.trim().length < 2))
    return "admin.announcements.missing.image";
  if (hasLink(draft) && !linkReady(draft))
    return "admin.announcements.missing.link";
  if (
    asks &&
    parts.poll &&
    (draft.question.trim().length < 2 ||
      filledOptions(draft).length < MIN_OPTIONS)
  )
    return "admin.announcements.missing.poll";
  if (parts.embed && !parseEmbedCode(draft.embedCode))
    return "admin.announcements.missing.embed";
  if (
    (asks && parts.poll && passed(draft.pollUntil)) ||
    (parts.feature && passed(draft.featureUntil))
  )
    return "admin.announcements.missing.date";
  return null;
}

const same = (one: NoteDraft, other: NoteDraft) =>
  JSON.stringify(one) === JSON.stringify(other);

/** Under which name a note waits: its own, or the one page being written. */
export const NEW_NOTE = "new";
const storageKey = (id: string) => `umbra.note.${id}`;

/** Told to whoever shows that a text is waiting, in this very tab. */
const CHANGED = "umbra:note-kept";

/** Puts the text aside, or clears its place once it says nothing new. */
export function keepDraft(id: string, draft: NoteDraft, start: NoteDraft) {
  try {
    if (same(draft, start)) localStorage.removeItem(storageKey(id));
    else localStorage.setItem(storageKey(id), JSON.stringify(draft));
  } catch {
    // Private windows and full disks: the text is still on the screen.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function dropDraft(id: string) {
  try {
    localStorage.removeItem(storageKey(id));
  } catch {
    // Nothing was kept in the first place.
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** What was put aside under this name, laid over the note it started from. */
export function keptDraft(id: string, start: NoteDraft): NoteDraft | null {
  try {
    const kept = localStorage.getItem(storageKey(id));
    if (!kept) return null;
    const draft = { ...start, ...(JSON.parse(kept) as Partial<NoteDraft>) };
    return same(draft, start) ? null : draft;
  } catch {
    return null;
  }
}

export function hasKeptDraft(id: string): boolean {
  try {
    return localStorage.getItem(storageKey(id)) !== null;
  } catch {
    return false;
  }
}

export function onKeptDraft(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
