"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocale, useTranslator } from "@/lib/i18n/client";

/** An optional line of text a move carries, sent under `name`. */
export type NoteField = {
  name: string;
  label: string;
  placeholder?: string;
  /** What is already written, so correcting a word starts from that word. */
  defaultValue?: string | null;
  /** Matches what the route accepts, so the box stops where the API would. */
  maxLength?: number;
};

/** One write the administration can make, as data a server component hands over. */
export type Move = {
  label: ReactNode;
  url: string;
  method?: "POST" | "PATCH" | "DELETE";
  body?: unknown;
  note?: NoteField;
  /** Asks first, in these words. For what cannot be taken back. */
  confirm?: string;
  /** Asks first too, for what reaches everybody but takes nothing away. */
  ask?: string;
  /** What the toast says once it is done. */
  done?: string;
};

/** The row after a list that has just been emptied: the next list's first. */
function following(row: HTMLElement | null) {
  if (!row) return null;
  return (
    [...document.querySelectorAll<HTMLElement>("li [data-row-first]")]
      .find(
        (element) =>
          !row.contains(element) &&
          row.compareDocumentPosition(element) &
            Node.DOCUMENT_POSITION_FOLLOWING,
      )
      ?.closest("li") ?? null
  );
}

/**
 * Every admin write, behind whatever button starts it.
 *
 * The admin screens are server components that read straight from the database;
 * a refresh after the call is what keeps the page truthful. The move stays busy
 * until that refresh is on screen, so a button never comes back to life for the
 * instant before its row leaves.
 *
 * A move that cannot be taken back asks first, in a real dialog rather than the
 * browser's own prompt: the native one cannot be translated and ignores the
 * theme. The same dialog carries the note, which stays optional: an empty box
 * sends no note, and emptying an existing one is how a word is taken back.
 *
 * `anchor` is whatever was pressed. When the row it sits in leaves the list,
 * the focus goes to the same place in the next row, so a queue is worked by
 * pressing Enter again rather than by tabbing back from the top of the page.
 *
 * `ahead` is for a place that shows the next thing without waiting for the
 * answer: the move is told as it leaves, and told again if it was refused.
 * Nothing is busy in between, since what is pressed next is another item.
 */
export function useMove(ahead?: {
  leave: (move: Move) => void;
  back: (move: Move) => void;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslator();
  const anchor = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLElement | null>(null);
  const row = useRef<HTMLElement | null>(null);

  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [asked, setAsked] = useState<Move | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const busy = !ahead && (sending || refreshing);
  // Read when the move leaves, so a new pair of functions starts nothing.
  const early = useRef(ahead);
  useEffect(() => {
    early.current = ahead;
  });

  // The row fades while the page is read again, and comes back if the move
  // left it where it was.
  useEffect(() => {
    if (busy) return;
    row.current?.removeAttribute("data-leaving");
    next.current = null;
  }, [busy]);

  useEffect(
    () => () => {
      const target = next.current;
      if (target?.isConnected && document.activeElement === document.body)
        target
          .querySelector<HTMLElement>("[data-row-first]")
          ?.focus({ preventScroll: true });
    },
    [],
  );

  const run = useCallback(
    async (move: Move, word?: string) => {
      const { leave, back } = early.current ?? {};
      setSending(true);
      if (leave) {
        setOpen(false);
        leave(move);
      }
      try {
        await request(move.url, {
          method: move.method ?? "PATCH",
          body: move.note
            ? {
                ...(move.body as object),
                [move.note.name]: word?.trim() || null,
              }
            : move.body,
        });
        if (move.done) toast.success(move.done);
        const here = leave ? null : (anchor.current?.closest("li") ?? null);
        row.current = here;
        here?.setAttribute("data-leaving", "");
        next.current = (here?.nextElementSibling ??
          here?.previousElementSibling ??
          following(here)) as HTMLElement | null;
        startRefresh(() => router.refresh());
      } catch (error) {
        toast.error(requestError(locale, error));
        back?.(move);
        // Refused most often because somebody else answered it first.
        if (back) startRefresh(() => router.refresh());
      } finally {
        setSending(false);
        // Another item's box may be open by now, when the move left early.
        if (!leave) setOpen(false);
      }
    },
    [locale, router],
  );

  /** Runs the move, or opens the dialog it asks through. */
  const start = useCallback(
    (move: Move) => {
      if (!move.confirm && !move.ask && !move.note) return void run(move);
      setNote(move.note?.defaultValue ?? "");
      setAsked(move);
      setOpen(true);
    },
    [run],
  );

  const dialog = asked ? (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{asked.label}</DialogTitle>
          {(asked.confirm ?? asked.ask) ? (
            <DialogDescription>{asked.confirm ?? asked.ask}</DialogDescription>
          ) : null}
        </DialogHeader>

        {asked.note ? (
          <div className="space-y-2">
            <Label htmlFor={`${asked.note.name}-note`}>
              {asked.note.label}
            </Label>
            <Textarea
              id={`${asked.note.name}-note`}
              value={note}
              maxLength={asked.note.maxLength ?? 500}
              rows={3}
              placeholder={asked.note.placeholder}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        ) : null}

        <DialogFooter>
          {/* Not "Cancel": the action this dialog confirms may itself be one. */}
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("common.back")}
          </Button>
          <Button
            variant={asked.confirm ? "destructive" : "default"}
            disabled={busy}
            onClick={() => void run(asked, note)}
          >
            {busy ? <SpinnerIcon /> : null}
            {asked.confirm ? t("common.delete") : asked.label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ) : null;

  return { anchor, busy, start, dialog };
}
