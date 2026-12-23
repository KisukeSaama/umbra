"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** How close to the limit the box starts counting, rather than counting always. */
const COUNT_FROM = 40;

/**
 * The staff's note on an account, read and written in its place in the row.
 *
 * It is the answer to "who is this?", so the text is the button: press it,
 * type, Enter. Leaving the box saves too, since a word typed and walked away
 * from was meant; Escape is how it is given up. The box stays open on what was
 * typed when the write fails, and emptying it is how a note is taken back
 * (`docs/adr/0020-staff-remember-who-is-who.md`).
 */
export function StaffNote({
  accountId,
  username,
  note,
  maxLength,
}: {
  accountId: string;
  /** Names the button for a reader who hears it out of its row. */
  username: string;
  note: string | null;
  maxLength: number;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslator();

  // What the row shows. Set on a successful write, so the new note is there
  // before the refresh brings it back from the server.
  const [shown, setShown] = useState(note);
  const [seen, setSeen] = useState(note);
  if (note !== seen) {
    setSeen(note);
    setShown(note);
  }

  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const editing = draft !== null;

  const box = useRef<HTMLTextAreaElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Set when the keyboard closes the box, so the focus goes back where it came
  // from; a press elsewhere has already said where it wants to be.
  const returnFocus = useRef(false);

  useEffect(() => {
    if (editing) {
      const field = box.current;
      field?.focus();
      field?.setSelectionRange(field.value.length, field.value.length);
    } else if (returnFocus.current) {
      returnFocus.current = false;
      trigger.current?.focus();
    }
  }, [editing]);

  async function save(byKeyboard: boolean) {
    if (busy || draft === null) return;
    const next = draft.replace(/\s*\n\s*/g, " ").trim() || null;
    if (next === shown) {
      returnFocus.current = byKeyboard;
      setDraft(null);
      return;
    }
    setBusy(true);
    try {
      const saved = await request<{ staffNote: string | null }>(
        `/api/admin/accounts/${accountId}/note`,
        { method: "PATCH", body: { staffNote: next } },
      );
      setShown(saved.staffNote);
      returnFocus.current = byKeyboard;
      setDraft(null);
      router.refresh();
    } catch (error) {
      toast.error(requestError(locale, error));
    } finally {
      setBusy(false);
    }
  }

  if (draft === null)
    return (
      <button
        ref={trigger}
        type="button"
        title={t("admin.accounts.note")}
        aria-label={
          shown
            ? `${username}: ${shown}`
            : `${t("admin.accounts.addNote")}: ${username}`
        }
        onClick={() => setDraft(shown ?? "")}
        className={cn(
          "hover:bg-foreground/5 focus-visible:ring-ring/50 -mx-2 w-fit max-w-[calc(100%+1rem)] cursor-text rounded-md px-2 py-1 text-left text-sm break-words transition-colors outline-none focus-visible:ring-3 pointer-coarse:min-h-11",
          shown
            ? "text-foreground"
            : "text-muted-foreground/90 decoration-foreground/25 underline decoration-dotted underline-offset-4",
        )}
      >
        {shown ?? t("admin.accounts.addNote")}
      </button>
    );

  const left = maxLength - draft.length;
  return (
    <div className="relative -mx-2">
      <textarea
        ref={box}
        rows={1}
        value={draft}
        maxLength={maxLength}
        readOnly={busy}
        aria-label={t("admin.accounts.note")}
        placeholder={t("admin.accounts.notePlaceholder")}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void save(false)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void save(true);
          } else if (event.key === "Escape") {
            event.preventDefault();
            returnFocus.current = true;
            setDraft(null);
          }
        }}
        className={cn(
          "bg-card border-ring ring-ring/30 placeholder:text-muted-foreground/80 field-sizing-content block w-full resize-none rounded-md border px-[calc(0.5rem-1px)] py-[calc(0.25rem-1px)] text-sm ring-3 outline-none pointer-coarse:py-2.5 pointer-coarse:text-base",
          busy && "opacity-60",
        )}
      />
      {left <= COUNT_FROM ? (
        <span
          aria-live="polite"
          className="text-muted-foreground absolute top-full right-1 text-xs tabular-nums"
        >
          {t("admin.accounts.noteLeft", { count: left })}
        </span>
      ) : null}
    </div>
  );
}
