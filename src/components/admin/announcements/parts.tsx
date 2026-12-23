import Image from "@/components/image";
import {
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
  type RefObject,
} from "react";

import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  linkReady,
  type NoteDraft,
} from "@/components/admin/announcements/draft";
import {
  CloseIcon,
  ImageIcon,
  PlusIcon,
  SpinnerIcon,
  UploadIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EMBED_RATIOS, type EmbedRatio } from "@/lib/announcements";
import { parseEmbedCode } from "@/lib/embed";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * What can hang off a note, one block each: a visual (ADR 0022), a link, a
 * question, a page set inside (ADR 0018), a place at the top of the home page.
 *
 * Most notes are a title and a few lines, so a block is only there once asked
 * for. Closing it takes the part off the note and keeps what was typed.
 */
type PartProps = {
  draft: NoteDraft;
  patch: (values: Partial<NoteDraft>) => void;
  onClose?: () => void;
};

function Block({
  title,
  onClose,
  children,
}: {
  title: string;
  /** Absent when the note cannot go out without this part. */
  onClose?: () => void;
  children: ReactNode;
}) {
  const t = useTranslator();
  return (
    <section
      aria-label={title}
      className="border-border/70 space-y-4 border-t pt-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-medium">{title}</h3>
        {onClose ? (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="-my-1 bg-transparent inset-ring-0 pointer-coarse:size-11"
            aria-label={t("admin.announcements.remove", { part: title })}
            onClick={onClose}
          >
            <CloseIcon />
          </Button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Field({
  id,
  label,
  className,
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function ImagePart({
  draft,
  patch,
  onClose,
  uploading,
  onFile,
}: PartProps & { uploading: boolean; onFile: (file: File) => void }) {
  const t = useTranslator();
  const input = useRef<HTMLInputElement>(null);
  const { image, imageAlt } = draft;

  return (
    <Block title={t("admin.announcements.image")} onClose={onClose}>
      <FilePicker input={input} onFile={onFile} />
      {image ? (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
          <div className="bg-muted ring-foreground/10 relative overflow-hidden rounded-lg ring-1">
            {/* Served by Umbra to signed-in readers, so the optimiser, which
                fetches without the reader's session, is skipped. */}
            <Image
              src={image.url}
              alt={imageAlt.trim()}
              width={image.width}
              height={image.height}
              sizes="(min-width: 640px) 11rem, 100vw"
              className={cn(
                "h-auto max-h-48 w-full object-contain",
                uploading && "opacity-50",
              )}
            />
            {uploading ? (
              <SpinnerIcon className="absolute inset-0 m-auto size-6" />
            ) : null}
          </div>
          <div className="space-y-3">
            <Field
              id="announcement-image-alt"
              label={t("admin.announcements.image.alt")}
            >
              <Input
                id="announcement-image-alt"
                value={imageAlt}
                maxLength={200}
                aria-describedby="announcement-image-alt-hint"
                onChange={(event) => patch({ imageAlt: event.target.value })}
              />
              <p
                id="announcement-image-alt-hint"
                className="text-muted-foreground text-xs text-pretty"
              >
                {t("admin.announcements.image.altHint")}
              </p>
            </Field>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="pointer-coarse:h-11"
              disabled={uploading}
              onClick={() => input.current?.click()}
            >
              <UploadIcon />
              {t("admin.announcements.image.replace")}
            </Button>
          </div>
        </div>
      ) : (
        <DropZone
          uploading={uploading}
          onFile={onFile}
          onChoose={() => input.current?.click()}
        />
      )}
    </Block>
  );
}

function FilePicker({
  input,
  onFile,
}: {
  input: RefObject<HTMLInputElement | null>;
  onFile: (file: File) => void;
}) {
  return (
    <input
      ref={input}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) onFile(file);
      }}
    />
  );
}

function DropZone({
  uploading,
  onFile,
  onChoose,
}: {
  uploading: boolean;
  onFile: (file: File) => void;
  onChoose: () => void;
}) {
  const t = useTranslator();
  const [dragging, setDragging] = useState(false);

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    // Whatever was dropped is sent: the server decodes it, and a file that is
    // not a picture is refused with a reason rather than ignored in silence.
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      title={t("admin.announcements.image.formats")}
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-7 text-center transition-colors",
        dragging ? "border-ring bg-accent" : "border-foreground/20",
      )}
    >
      {uploading ? (
        <SpinnerIcon className="text-muted-foreground size-6" />
      ) : (
        <ImageIcon className="text-muted-foreground size-6" />
      )}
      <p className="text-sm text-balance">
        {uploading
          ? t("admin.announcements.image.uploading")
          : t("admin.announcements.image.drop")}
      </p>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="pointer-coarse:h-11"
        disabled={uploading}
        onClick={onChoose}
      >
        <UploadIcon />
        {t("admin.announcements.image.choose")}
      </Button>
    </div>
  );
}

export function LinkPart({ draft, patch, onClose }: PartProps) {
  const t = useTranslator();
  const funding = draft.category === "funding";
  return (
    <Block
      title={t("admin.announcements.link")}
      onClose={funding ? undefined : onClose}
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Field
          id="announcement-link-url"
          label={t("admin.announcements.link.url")}
        >
          <Input
            id="announcement-link-url"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={draft.linkUrl}
            aria-invalid={
              (draft.linkUrl.length > 8 && !linkReady(draft)) || undefined
            }
            onChange={(event) => patch({ linkUrl: event.target.value })}
          />
        </Field>
        <Field
          id="announcement-link-label"
          label={t("admin.announcements.link.label")}
        >
          <Input
            id="announcement-link-label"
            value={draft.linkLabel}
            maxLength={60}
            placeholder={funding ? t("news.funding.cta") : t("news.openLink")}
            onChange={(event) => patch({ linkLabel: event.target.value })}
          />
        </Field>
      </div>
    </Block>
  );
}

/**
 * The question and its answers.
 *
 * Each answer carries a key of its own: keyed by position, removing the second
 * of four made React reuse the row, and the caret stayed in a field that now
 * held somebody else's words.
 */
export function PollPart({
  draft,
  patch,
  onClose,
  today,
  asking,
}: PartProps & { today: string; asking: string | null }) {
  const t = useTranslator();
  const { options } = draft;
  const [keys, setKeys] = useState(() => options.map((_, index) => index));
  const nextKey = useRef(options.length);
  const list = useRef<HTMLFieldSetElement>(null);

  function add() {
    const key = nextKey.current++;
    setKeys((current) => [...current, key]);
    patch({ options: [...options, ""] });
    requestAnimationFrame(() =>
      [...(list.current?.querySelectorAll("input") ?? [])].at(-1)?.focus(),
    );
  }

  return (
    <Block title={t("admin.announcements.poll")} onClose={onClose}>
      <Input
        value={draft.question}
        maxLength={200}
        aria-label={t("admin.polls.question")}
        className="font-medium"
        onChange={(event) => patch({ question: event.target.value })}
      />
      <fieldset ref={list} className="space-y-2">
        <legend className="sr-only">{t("admin.polls.options")}</legend>
        {options.map((option, index) => (
          <div key={keys[index] ?? index} className="flex gap-2">
            <Input
              value={option}
              maxLength={80}
              placeholder={`${t("admin.polls.option")} ${index + 1}`}
              aria-label={`${t("admin.polls.option")} ${index + 1}`}
              onChange={(event) =>
                patch({
                  options: options.map((one, i) =>
                    i === index ? event.target.value : one,
                  ),
                })
              }
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (
                  index === options.length - 1 &&
                  options.length < MAX_OPTIONS
                )
                  add();
              }}
            />
            {options.length > MIN_OPTIONS ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="bg-transparent inset-ring-0 pointer-coarse:size-11"
                aria-label={`${t("common.delete")} ${index + 1}`}
                onClick={() => {
                  setKeys((current) => current.filter((_, i) => i !== index));
                  patch({ options: options.filter((_, i) => i !== index) });
                }}
              >
                <CloseIcon />
              </Button>
            ) : null}
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        {options.length < MAX_OPTIONS ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="pointer-coarse:h-11"
            onClick={add}
          >
            <PlusIcon />
            {t("admin.polls.addOption")}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <Label htmlFor="poll-until" className="whitespace-nowrap">
            {t("admin.polls.until")}
          </Label>
          <Input
            id="poll-until"
            type="date"
            className="w-40"
            value={draft.pollUntil}
            min={today}
            onChange={(event) => patch({ pollUntil: event.target.value })}
          />
        </div>
      </div>
      {asking ? (
        <p className="text-muted-foreground text-xs text-pretty">
          {t("admin.polls.replaces", { question: asking })}
        </p>
      ) : null}
    </Block>
  );
}

export function EmbedPart({ draft, patch, onClose }: PartProps) {
  const t = useTranslator();
  // Base UI prints the raw value in the trigger unless it is told the labels.
  const ratios = EMBED_RATIOS.map((value) => ({
    value,
    label: t(`admin.announcements.embed.ratio.${value}`),
  }));
  return (
    <Block title={t("admin.announcements.embed")} onClose={onClose}>
      <Field
        id="announcement-embed-code"
        label={t("admin.announcements.embed.code")}
      >
        <Textarea
          id="announcement-embed-code"
          rows={3}
          className="font-mono text-xs"
          spellCheck={false}
          placeholder='<iframe src="https://..."></iframe>'
          value={draft.embedCode}
          aria-invalid={
            (draft.embedCode !== "" && !parseEmbedCode(draft.embedCode)) ||
            undefined
          }
          onChange={(event) => {
            const embedCode = event.target.value;
            // The snippet's own dimensions are the best first guess.
            const guessed = parseEmbedCode(embedCode)?.ratio;
            patch(guessed ? { embedCode, embedRatio: guessed } : { embedCode });
          }}
        />
      </Field>
      <Field
        id="announcement-embed-ratio"
        label={t("admin.announcements.embed.ratio")}
        className="max-w-48"
      >
        <Select
          items={ratios}
          value={draft.embedRatio}
          onValueChange={(value) => patch({ embedRatio: value as EmbedRatio })}
        >
          <SelectTrigger id="announcement-embed-ratio" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ratios.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </Block>
  );
}

export function FeaturePart({
  draft,
  patch,
  onClose,
  today,
}: PartProps & { today: string }) {
  const t = useTranslator();
  return (
    <Block title={t("admin.announcements.feature")} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <Label htmlFor="announcement-feature-until">
            {t("admin.announcements.feature.until")}
          </Label>
          <Input
            id="announcement-feature-until"
            type="date"
            className="w-40"
            value={draft.featureUntil}
            min={today}
            aria-describedby="announcement-feature-until-hint"
            onChange={(event) => patch({ featureUntil: event.target.value })}
          />
        </div>
        <p
          id="announcement-feature-until-hint"
          className="text-muted-foreground min-w-52 flex-1 text-xs text-pretty"
        >
          {t("admin.announcements.feature.untilHint")}
        </p>
      </div>
    </Block>
  );
}
