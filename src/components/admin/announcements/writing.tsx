"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { BoldIcon, BulletsIcon, LinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslator } from "@/lib/i18n/client";
import {
  continueList,
  insertLink,
  toggleBold,
  toggleList,
  type TextEdit,
} from "@/lib/note-writing";

/**
 * The page a note is written on: its title, its words, and three buttons.
 *
 * One sheet rather than two boxes, so it reads as writing and not as a form.
 * The buttons act on the selection and the preview shows what they did, which
 * is why nothing here explains any mark.
 */
export function Writing({
  title,
  content,
  onTitle,
  onContent,
}: {
  title: string;
  content: string;
  onTitle: (value: string) => void;
  onContent: (value: string) => void;
}) {
  const t = useTranslator();
  const area = useRef<HTMLTextAreaElement>(null);
  const address = useRef<HTMLInputElement>(null);
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState("");
  const [refused, setRefused] = useState(false);

  /**
   * Typed in rather than set, so Ctrl+Z takes it back like anything else. The
   * command is old and every browser still has it; the plain write under it is
   * for the day one does not.
   */
  function apply(edit: TextEdit) {
    const field = area.current;
    if (!field) return;
    field.focus();
    field.setSelectionRange(edit.from, edit.to);
    const typed = edit.insert
      ? document.execCommand("insertText", false, edit.insert)
      : document.execCommand("delete");
    if (!typed)
      onContent(
        content.slice(0, edit.from) + edit.insert + content.slice(edit.to),
      );
    // After React has written the value back, which moves the caret to the end.
    requestAnimationFrame(() =>
      field.setSelectionRange(edit.selectFrom, edit.selectTo),
    );
  }

  function selection(): [number, number] {
    const field = area.current;
    return field
      ? [field.selectionStart, field.selectionEnd]
      : [content.length, content.length];
  }

  function addLink() {
    const edit = insertLink(content, ...selection(), url);
    if (!edit) return setRefused(true);
    setLinking(false);
    setUrl("");
    apply(edit);
  }

  function openLink() {
    setRefused(false);
    setLinking((open) => !open);
    if (!linking) requestAnimationFrame(() => address.current?.focus());
    else area.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      const [from, to] = selection();
      const edit = from === to ? continueList(content, from) : null;
      if (!edit) return;
      event.preventDefault();
      apply(edit);
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey)
      return;
    if (event.key === "b") {
      event.preventDefault();
      apply(toggleBold(content, ...selection()));
    } else if (event.key === "k") {
      // The site's own search opens on the same keys; here they mean a link.
      event.preventDefault();
      event.stopPropagation();
      openLink();
    }
  }

  const tool =
    "bg-transparent inset-ring-0 pointer-coarse:size-11 aria-expanded:bg-foreground/9";

  return (
    <div className="border-input focus-within:border-ring focus-within:ring-ring/30 dark:bg-input/20 rounded-xl border transition-shadow focus-within:ring-3">
      <input
        id="announcement-title"
        value={title}
        maxLength={120}
        aria-label={t("common.title")}
        placeholder={t("common.title")}
        autoComplete="off"
        className="placeholder:text-muted-foreground/70 w-full bg-transparent px-4 pt-4 pb-3 text-xl leading-tight font-semibold tracking-tight outline-none sm:px-5 sm:text-2xl"
        onChange={(event) => onTitle(event.target.value)}
        onKeyDown={(event) => {
          // Enter goes on to the text: it never sends a note half written.
          if (event.key !== "Enter") return;
          event.preventDefault();
          area.current?.focus();
        }}
      />

      <div
        role="toolbar"
        aria-label={t("admin.announcements.format")}
        className="border-border/70 flex items-center gap-0.5 border-y px-2.5 py-1 sm:px-3.5"
      >
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className={tool}
          title={t("admin.announcements.format.bold")}
          aria-label={t("admin.announcements.format.bold")}
          onClick={() => apply(toggleBold(content, ...selection()))}
        >
          <BoldIcon />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className={tool}
          title={t("admin.announcements.format.list")}
          aria-label={t("admin.announcements.format.list")}
          onClick={() => apply(toggleList(content, ...selection()))}
        >
          <BulletsIcon />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className={tool}
          title={t("admin.announcements.format.link")}
          aria-label={t("admin.announcements.format.link")}
          aria-expanded={linking}
          onClick={openLink}
        >
          <LinkIcon />
        </Button>

        {linking ? (
          <div className="ml-1.5 flex min-w-0 flex-1 items-center gap-1.5">
            <Input
              ref={address}
              type="url"
              inputMode="url"
              value={url}
              placeholder="https://"
              aria-label={t("admin.announcements.format.address")}
              aria-invalid={refused || undefined}
              className="h-8 max-w-80 pointer-coarse:h-11"
              onChange={(event) => {
                setUrl(event.target.value);
                setRefused(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addLink();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  setLinking(false);
                  area.current?.focus();
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="pointer-coarse:h-11"
              disabled={!url.trim()}
              onClick={addLink}
            >
              {t("admin.announcements.format.add")}
            </Button>
          </div>
        ) : null}
      </div>

      <textarea
        ref={area}
        id="announcement-content"
        value={content}
        maxLength={4000}
        aria-label={t("admin.announcements.placeholder")}
        placeholder={t("admin.announcements.placeholder")}
        className="placeholder:text-muted-foreground/80 field-sizing-content block min-h-44 w-full resize-none bg-transparent px-4 py-4 text-base leading-relaxed outline-none sm:px-5 xl:min-h-56"
        onChange={(event) => onContent(event.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
