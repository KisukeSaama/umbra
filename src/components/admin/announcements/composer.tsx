"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import {
  dateField,
  draftOf,
  dropDraft,
  endOfDay,
  filledOptions,
  hasLink,
  keepDraft,
  keptDraft,
  missing,
  NEW_NOTE,
  PARTS,
  type NoteDraft,
  type Part,
  type UploadedImage,
} from "@/components/admin/announcements/draft";
import {
  EmbedPart,
  FeaturePart,
  ImagePart,
  LinkPart,
  PollPart,
} from "@/components/admin/announcements/parts";
import { Preview } from "@/components/admin/announcements/preview";
import { Writing } from "@/components/admin/announcements/writing";
import { FilterButton, Filters } from "@/components/admin/filters";
import { BIG_BUTTON } from "@/components/admin/page-action";
import { ApiError, request, requestError } from "@/components/client-api";
import { CloseIcon, PlusIcon, SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ANNOUNCEMENT_CATEGORIES, MAX_UPLOAD_BYTES } from "@/lib/announcements";
import type { StaffAnnouncement } from "@/lib/domain/announcements";
import { translateError, type TranslationKey } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const DAY_MS = 86_400_000;

/**
 * Writing a note, or correcting one, with the note itself beside it.
 *
 * The kind of note comes first because it decides the rest: a fundraiser asks
 * for its address and says so by opening that block. Then the page to write
 * on, then what can hang off it. The other half is what members will read,
 * redrawn as it is typed; where there is no room for two halves, a switch turns
 * the page over.
 *
 * Nothing typed is ever lost without a word. The text is put aside in the
 * browser at every change, so a reload, a wrong link or a closed tab bring it
 * back, and leaving on purpose asks whether to keep it.
 */
export function Composer(props: {
  editing: StaffAnnouncement | null;
  /** The question members are being asked now, which a new one would close. */
  asking: string | null;
  /** Where the page goes once the composer is closed. */
  closeHref: string;
}) {
  // What was put aside is only known in the browser. The first drawing, which
  // has to match the server's, goes without it, and the real one replaces it
  // before anybody types.
  const inBrowser = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return (
    <Sheet
      key={`${props.editing?.id ?? NEW_NOTE}:${inBrowser}`}
      inBrowser={inBrowser}
      {...props}
    />
  );
}

function Sheet({
  editing,
  asking,
  closeHref,
  inBrowser,
}: {
  editing: StaffAnnouncement | null;
  asking: string | null;
  closeHref: string;
  inBrowser: boolean;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const place = editing?.id ?? NEW_NOTE;

  const [start] = useState(() => draftOf(editing));
  const [kept] = useState(() => (inBrowser ? keptDraft(place, start) : null));
  const [draft, setDraft] = useState<NoteDraft>(kept ?? start);
  // Counted up when the text is replaced whole, so the blocks holding a state
  // of their own start from it.
  const [round, setRound] = useState(0);
  const [found, setFound] = useState(kept !== null);
  const [reading, setReading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState<"send" | "draft" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const sent = useRef(false);

  // Read once: the earliest end a date may be given, today included.
  const [now] = useState(() => Date.now());
  const today = dateField(new Date(now));

  const out = editing?.published ?? false;
  // Votes are cast on a wording, so a question that was ever out is final.
  const asks = !editing?.publishedAt;
  const patch = (values: Partial<NoteDraft>) =>
    setDraft((current) => ({ ...current, ...values }));
  const setPart = (part: Part, on: boolean) =>
    patch({ parts: { ...draft.parts, [part]: on } });

  const lacks = missing(draft, { today, asks });
  const busy = sending !== null;
  const changed = JSON.stringify(draft) !== JSON.stringify(start);

  useEffect(() => {
    if (inBrowser && !sent.current) keepDraft(place, draft, start);
  }, [inBrowser, place, draft, start]);

  // Opened from anywhere down the page, so the page comes back up to it, on
  // the title when it is still to be written and at the end of the text when
  // it is there to be corrected.
  useEffect(() => {
    if (!inBrowser) return;
    window.scrollTo({ top: 0 });
    // A phone would cover half the screen with its keyboard before anybody
    // has seen what opened.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const field = form.current?.querySelector<
      HTMLInputElement | HTMLTextAreaElement
    >(start.title ? "#announcement-content" : "#announcement-title");
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [inBrowser, start]);

  /**
   * Sends the file as it is and shows what came back: the picture Umbra kept,
   * already resized and stripped, so the preview is what members will see.
   */
  async function upload(file: File) {
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error(translateError(locale, "error.imageTooLarge"));
      return;
    }
    setPart("image", true);
    setUploading(true);
    try {
      const response = await fetch("/api/admin/uploads", {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      const body = (await response.json().catch(() => ({}))) as {
        messageKey?: string;
      } & Partial<UploadedImage>;
      if (!response.ok || !body.key || !body.url)
        throw new ApiError(body.messageKey);
      patch({
        image: {
          key: body.key,
          url: body.url,
          width: body.width ?? 1,
          height: body.height ?? 1,
        },
      });
    } catch (error) {
      toast.error(requestError(locale, error));
    } finally {
      setUploading(false);
    }
  }

  /*
   * A picture pasted anywhere in the composer is the visual: a screenshot is
   * usually on the clipboard, not in a file. Text pastes as text, since only
   * a clipboard carrying an image is taken over.
   */
  function onPaste(event: ClipboardEvent) {
    const file = event.clipboardData.files[0];
    if (!file?.type.startsWith("image/")) return;
    event.preventDefault();
    void upload(file);
  }

  async function submit(published: boolean) {
    if (lacks || uploading || busy) return;
    setSending(published ? "send" : "draft");
    const { parts } = draft;
    try {
      await request(
        editing
          ? `/api/admin/announcements/${editing.id}`
          : "/api/admin/announcements",
        {
          method: editing ? "PATCH" : "POST",
          body: {
            title: draft.title,
            content: draft.content,
            category: draft.category,
            published,
            link: hasLink(draft)
              ? {
                  url: draft.linkUrl.trim(),
                  label: draft.linkLabel.trim() || null,
                }
              : null,
            embed: parts.embed
              ? { code: draft.embedCode, ratio: draft.embedRatio }
              : null,
            image:
              parts.image && draft.image
                ? { key: draft.image.key, alt: draft.imageAlt.trim() }
                : null,
            featured: parts.feature
              ? { until: endOfDay(draft.featureUntil)?.toISOString() ?? null }
              : null,
            ...(asks
              ? {
                  poll: parts.poll
                    ? {
                        question: draft.question.trim(),
                        options: filledOptions(draft),
                        endsAt:
                          endOfDay(draft.pollUntil)?.toISOString() ?? null,
                      }
                    : null,
                }
              : {}),
          },
        },
      );
      sent.current = true;
      dropDraft(place);
      toast.success(
        t(
          published && !out
            ? "admin.announcements.published"
            : "admin.announcements.saved",
        ),
      );
      router.push(closeHref);
      router.refresh();
    } catch (error) {
      toast.error(requestError(locale, error));
      setSending(null);
    }
  }

  function close(keep: boolean) {
    if (!keep) {
      sent.current = true;
      dropDraft(place);
    }
    router.push(closeHref);
  }

  function startOver() {
    setDraft(start);
    setRound((count) => count + 1);
    setFound(false);
  }

  const offered = PARTS.filter(
    (part) =>
      !(part === "link" ? hasLink(draft) : draft.parts[part]) &&
      (part !== "poll" || asks),
  );
  const part = (one: Part) => ({
    draft,
    patch,
    onClose: () => setPart(one, false),
  });
  const daysLeft = draft.pollUntil
    ? Math.ceil(((endOfDay(draft.pollUntil)?.getTime() ?? now) - now) / DAY_MS)
    : null;

  return (
    <form
      ref={form}
      aria-label={t(
        editing ? "admin.announcements.edit" : "admin.announcements.compose",
      )}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void submit(true);
      }}
      onPaste={onPaste}
      className="bg-card ring-foreground/10 rounded-2xl ring-1 max-sm:-mx-4 max-sm:rounded-none"
    >
      <div className="border-border/70 flex items-center gap-3 border-b py-3 pr-3 pl-4 sm:pl-6">
        <h2 className="min-w-0 flex-1 font-heading truncate text-3xl leading-tight max-xl:hidden">
          {t(
            editing
              ? "admin.announcements.edit"
              : "admin.announcements.compose",
          )}
        </h2>
        <Turn reading={reading} onTurn={setReading} />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="ml-auto bg-transparent inset-ring-0 pointer-coarse:size-11"
          aria-label={t("common.close")}
          title={t("common.close")}
          disabled={busy}
          onClick={() => (changed ? setLeaving(true) : close(false))}
        >
          <CloseIcon />
        </Button>
      </div>

      <div className="grid xl:grid-cols-2">
        <div
          className={cn(
            "min-w-0 space-y-5 p-4 sm:p-6",
            reading && "max-xl:hidden",
          )}
        >
          {found ? (
            <p className="bg-accent flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg py-1.5 pr-1.5 pl-3.5 text-sm">
              {t("admin.announcements.found")}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="pointer-coarse:h-11"
                onClick={startOver}
              >
                {t(
                  editing
                    ? "admin.announcements.revert"
                    : "admin.announcements.startOver",
                )}
              </Button>
            </p>
          ) : null}

          <fieldset>
            <legend className="sr-only">
              {t("admin.announcements.category")}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {ANNOUNCEMENT_CATEGORIES.map((value) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="announcement-category"
                    value={value}
                    checked={draft.category === value}
                    onChange={() => patch({ category: value })}
                    className="peer sr-only"
                  />
                  <span className="border-border text-muted-foreground hover:text-foreground peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:ring-ring/50 inline-flex h-8 items-center rounded-full border px-3 text-sm transition-colors peer-focus-visible:ring-3 pointer-coarse:h-11 pointer-coarse:px-4">
                    {t(`news.category.${value}` as TranslationKey)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Writing
            title={draft.title}
            content={draft.content}
            onTitle={(title) => patch({ title })}
            onContent={(content) => patch({ content })}
          />

          {hasLink(draft) ? <LinkPart {...part("link")} /> : null}
          {draft.parts.image ? (
            <ImagePart
              {...part("image")}
              uploading={uploading}
              onFile={(file) => void upload(file)}
            />
          ) : null}
          {draft.parts.poll && asks ? (
            <PollPart
              key={round}
              {...part("poll")}
              today={today}
              asking={asking}
            />
          ) : null}
          {draft.parts.embed ? <EmbedPart {...part("embed")} /> : null}
          {draft.parts.feature ? (
            <FeaturePart {...part("feature")} today={today} />
          ) : null}

          {offered.length > 0 ? (
            <div
              role="group"
              aria-label={t("admin.announcements.extras")}
              className="flex flex-wrap gap-1.5"
            >
              {offered.map((one) => (
                <Button
                  key={one}
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="pointer-coarse:h-11"
                  onClick={() => setPart(one, true)}
                >
                  <PlusIcon />
                  {t(`admin.announcements.${one}`)}
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        <section
          aria-label={t("admin.announcements.preview")}
          className={cn(
            "bg-background border-border/70 min-w-0 p-4 py-6 sm:p-8 xl:border-l",
            !reading && "max-xl:hidden",
          )}
        >
          <div className="xl:sticky xl:top-24">
            <Preview
              draft={draft}
              asked={asks ? null : (editing?.poll ?? null)}
              daysLeft={asks ? daysLeft : null}
            />
          </div>
        </section>
      </div>

      <div className="border-border/70 bg-card z-10 flex flex-wrap items-center gap-2 border-t p-4 lg:sticky lg:bottom-0 sm:rounded-b-2xl sm:px-6 sm:py-4">
        <Button
          type="submit"
          size="lg"
          disabled={lacks !== null || uploading || busy}
          className={BIG_BUTTON}
        >
          {sending === "send" ? <SpinnerIcon /> : null}
          {t(out ? "common.save" : "admin.announcements.publish")}
        </Button>
        {out ? null : (
          <Button
            type="button"
            size="lg"
            variant="secondary"
            className={BIG_BUTTON}
            disabled={
              lacks !== null || uploading || busy || draft.parts.feature
            }
            onClick={() => void submit(false)}
          >
            {sending === "draft" ? <SpinnerIcon /> : null}
            {t("admin.announcements.saveDraft")}
          </Button>
        )}
        <p role="status" className="text-muted-foreground px-1 text-sm">
          {changed && lacks
            ? t(lacks)
            : !out && draft.parts.feature
              ? t("admin.announcements.draftFeature")
              : null}
        </p>
      </div>

      <Dialog open={leaving} onOpenChange={setLeaving}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("admin.announcements.leave")}</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => close(false)}
            >
              {t("admin.announcements.leave.drop")}
            </Button>
            <Button onClick={() => close(true)}>
              {t("admin.announcements.leave.keep")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

/** The two sides of the page, where only one fits. */
function Turn({
  reading,
  onTurn,
}: {
  reading: boolean;
  onTurn: (reading: boolean) => void;
}) {
  const t = useTranslator();
  return (
    <Filters
      role="group"
      label={t("admin.announcements.compose")}
      className="w-fit xl:hidden"
    >
      {[false, true].map((side) => (
        <FilterButton
          key={String(side)}
          active={reading === side}
          onClick={() => onTurn(side)}
        >
          <span className="px-2">
            {t(
              side
                ? "admin.announcements.preview"
                : "admin.announcements.write",
            )}
          </span>
        </FilterButton>
      ))}
    </Filters>
  );
}
