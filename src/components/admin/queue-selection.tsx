import { useRouter } from "@/client/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { TOOL } from "@/components/admin/filters";
import { FollowUpIcon, SpinnerIcon } from "@/components/icons";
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
import type { QueueMoveOutcome } from "@/lib/domain/queue-moves";
import { translateError, type TranslationKey } from "@/lib/i18n";
import { useTranslator } from "@/lib/i18n/client";
import { bulkMovesFor, type BulkMove, type QueueItemKind } from "@/lib/queue";
import { cn } from "@/lib/utils";

/**
 * Several rows of the request queue, worked in one gesture.
 *
 * Each row carries a checkbox, which registers it here with the moves that are
 * legal for it. The selection is only ever read against what is still
 * registered, so a row that leaves the page after a refresh leaves the
 * selection with it, and nothing is sent about a row no longer on screen.
 *
 * A selection never spans pages. Page two is other rows, and a move sent to
 * rows the administration cannot see is a decision nobody looked at.
 *
 * Most visits answer one row at a time, so the boxes are not there until they
 * are asked for. From then on it is worked the way a mail client is: a
 * shift-press ticks, or unticks, every row between the last one pressed and
 * this one, and Escape puts the boxes away.
 */

type SelectableRow = {
  kind: QueueItemKind;
  id: string;
  title: string;
  moves: readonly BulkMove[];
  /**
   * The row's refusal is a cancellation: a request already taken up, whose
   * own button says "Cancel" rather than "Reject".
   */
  cancels?: boolean;
};

type SelectionState = {
  /** The boxes are drawn. */
  active: boolean;
  setActive: (active: boolean) => void;
  rows: ReadonlyMap<string, SelectableRow>;
  selected: ReadonlySet<string>;
  register: (row: SelectableRow) => void;
  unregister: (id: string) => void;
  toggle: (id: string, range: boolean) => void;
  setPage: (on: boolean) => void;
  clear: () => void;
  /** Replaces the selection, as a move does with the rows it could not reach. */
  tick: (ids: readonly string[]) => void;
};

const SelectionContext = createContext<SelectionState | null>(null);

function useSelection(): SelectionState {
  const state = useContext(SelectionContext);
  if (!state) throw new Error("A queue checkbox sits outside QueueSelection.");
  return state;
}

const MOVE_LABELS = {
  accept: "admin.requests.accept",
  postpone: "admin.requests.postpone",
  reject: "admin.requests.reject",
  reopen: "admin.requests.reopen",
} as const satisfies Record<BulkMove, TranslationKey>;

const MOVE_TITLES = {
  accept: "admin.queue.bulk.accept",
  postpone: "admin.queue.bulk.postpone",
  reject: "admin.queue.bulk.reject",
  reopen: "admin.queue.bulk.reopen",
} as const satisfies Record<BulkMove, TranslationKey>;

/**
 * A refusal reaching only requests already taken up is named as their rows
 * name it, a cancellation; any new request or ask among them makes it a
 * refusal again, which is what it is for those.
 */
function wording(move: BulkMove, rows: readonly SelectableRow[]) {
  const cancels =
    move === "reject" &&
    rows.length > 0 &&
    rows.every((row) => !row.moves.includes(move) || row.cancels);
  return cancels
    ? {
        label: "admin.requests.cancel" as const,
        title: "admin.queue.bulk.cancel" as const,
      }
    : { label: MOVE_LABELS[move], title: MOVE_TITLES[move] };
}

/** What the box under a move invites, as on the row's own button. */
const NOTE_PLACEHOLDERS = {
  accept: "admin.requests.notePlaceholder",
  postpone: "admin.requests.postponeNotePlaceholder",
  reject: "admin.requests.declineNotePlaceholder",
  reopen: "admin.requests.declineNotePlaceholder",
} as const satisfies Record<BulkMove, TranslationKey>;

export function QueueSelection({ children }: { children: ReactNode }) {
  const [rows, setRows] = useState<ReadonlyMap<string, SelectableRow>>(
    () => new Map(),
  );
  const [active, setActive] = useState(false);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());

  const register = useCallback((row: SelectableRow) => {
    setRows((current) => new Map(current).set(row.id, row));
  }, []);
  const unregister = useCallback((id: string) => {
    setRows((current) => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });
  }, []);
  // Where the last press landed, which a shift-press extends from.
  const anchor = useRef<string | null>(null);
  const toggle = useCallback((id: string, range: boolean) => {
    const from = anchor.current;
    anchor.current = id;
    setTicked((current) => {
      const next = new Set(current);
      const on = !current.has(id);
      const span = range && from !== null ? between(from, id) : [id];
      for (const one of span) {
        if (on) next.add(one);
        else next.delete(one);
      }
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    anchor.current = null;
    setTicked(new Set());
    setActive(false);
  }, []);
  const tick = useCallback((ids: readonly string[]) => {
    anchor.current = null;
    setTicked(new Set(ids));
  }, []);

  // What is ticked and still on the page: see the note at the top.
  const selected = useMemo(
    () => new Set([...ticked].filter((id) => rows.has(id))),
    [ticked, rows],
  );
  const setPage = useCallback(
    (on: boolean) => setTicked(on ? new Set(rows.keys()) : new Set()),
    [rows],
  );

  const state = useMemo(
    () => ({
      active,
      setActive,
      rows,
      selected,
      register,
      unregister,
      toggle,
      setPage,
      clear,
      tick,
    }),
    [
      active,
      rows,
      selected,
      register,
      unregister,
      toggle,
      setPage,
      clear,
      tick,
    ],
  );

  return (
    <SelectionContext.Provider value={state}>
      {children}
      <BulkBar />
    </SelectionContext.Provider>
  );
}

/**
 * The rows from one box to another, both included, in the order on screen.
 *
 * Read from the page rather than from the registry: the registry is filled in
 * whatever order the rows mounted, and a range is what the eye sees.
 */
function between(from: string, to: string): string[] {
  const order = Array.from(
    document.querySelectorAll<HTMLInputElement>("[data-queue-select]"),
    (input) => input.dataset.queueSelect ?? "",
  );
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start === -1 || end === -1) return [to];
  return order.slice(Math.min(start, end), Math.max(start, end) + 1);
}

/** What is done to several rows at once, held at the foot of the screen. */
export const SELECTION_BAR =
  "dark umbra-night dark:bg-card! sticky bottom-3 z-20 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl p-3 pl-5 shadow-lg [&_button]:h-11";

/** What brings the boxes out, and puts them away. Sits in the toolbar. */
export function QueueSelectToggle() {
  const t = useTranslator();
  const { active, setActive, clear, rows } = useSelection();
  if (rows.size === 0) return null;

  return (
    <Button
      size="lg"
      variant="ghost"
      aria-pressed={active}
      aria-label={t("admin.queue.selectMode")}
      title={t("admin.queue.selectMode")}
      className={cn(
        TOOL,
        "aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:[&_svg]:text-background!",
      )}
      onClick={() => (active ? clear() : setActive(true))}
    >
      <FollowUpIcon />
      <span className="hidden 2xl:inline">{t("admin.queue.selectMode")}</span>
    </Button>
  );
}

/**
 * The box that ticks, or unticks, every row of the page. In the head of the
 * table where there is one, over the boxes it answers for; on a line of its own
 * above the list where there is not, pinned as that head is.
 */
export function QueueSelectPage({ head = false }: { head?: boolean }) {
  const t = useTranslator();
  const { active, rows, selected, setPage } = useSelection();
  if (!active) return null;
  const all = rows.size > 0 && selected.size === rows.size;
  const some = selected.size > 0 && !all;

  return (
    <label
      className={
        head
          ? "-m-3 flex cursor-pointer p-3"
          : "text-muted-foreground in-data-bar-stuck:bg-background in-data-bar-stuck:shadow-[0_1px_0_var(--border)] top-[calc(var(--umbra-sticky-top)+var(--umbra-bar,0px))] z-10 -mx-4 flex cursor-pointer items-center gap-3.5 px-4 py-2 text-sm sm:-mx-6 sm:px-6 lg:sticky lg:-mx-10 lg:px-10 xl:hidden pointer-coarse:min-h-11 [@media(min-height:30rem)]:sticky"
      }
    >
      <input
        type="checkbox"
        className="accent-primary size-4"
        checked={all}
        ref={(input) => {
          if (input) input.indeterminate = some;
        }}
        disabled={rows.size === 0}
        onChange={() => setPage(!all)}
      />
      <span className={head ? "sr-only" : undefined}>
        {t("admin.queue.selectPage")}
      </span>
    </label>
  );
}

/** One row's box, which is also how the row tells the selection it exists. */
export function QueueSelectBox({
  kind,
  id,
  title,
  moves,
  cancels,
}: SelectableRow) {
  const t = useTranslator();
  const { active, register, unregister, selected, toggle } = useSelection();
  // The array is rebuilt on every server render; what it holds is what counts.
  const movesKey = moves.join(",");

  useEffect(() => {
    register({
      kind,
      id,
      title,
      moves: movesKey ? (movesKey.split(",") as BulkMove[]) : [],
      cancels,
    });
    return () => unregister(id);
  }, [register, unregister, kind, id, title, movesKey, cancels]);

  if (!active) return null;

  // A press rather than a change, since only a press says whether shift was
  // held; the keyboard's space bar is a press too. The label around the box
  // widens what can be hit without widening what is drawn.
  return (
    <label className="-m-3 flex shrink-0 cursor-pointer p-3">
      <input
        type="checkbox"
        data-queue-select={id}
        className="accent-primary size-4"
        checked={selected.has(id)}
        readOnly
        // A shift-press would otherwise also select the text it crosses.
        onMouseDown={(event) => {
          if (event.shiftKey) event.preventDefault();
        }}
        onClick={(event) => toggle(id, event.shiftKey)}
        aria-label={t("admin.queue.select", { title })}
      />
    </label>
  );
}

/**
 * The bar that holds the moves, pinned to the bottom while anything is ticked.
 *
 * Every move goes through a dialog that names the rows it will reach, since a
 * selection is easy to widen by one press too many and the members on the
 * other end each get a notification.
 */
function BulkBar() {
  const t = useTranslator();
  const router = useRouter();
  const { active, rows, selected, clear, tick } = useSelection();
  const [pending, setPending] = useState<BulkMove | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const chosen = useMemo(
    () => [...selected].flatMap((id) => rows.get(id) ?? []),
    [rows, selected],
  );
  const offered = bulkMovesFor(chosen);
  const reached = pending
    ? chosen.filter((row) => row.moves.includes(pending))
    : [];

  async function run(move: BulkMove) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          move,
          adminNote: move === "reopen" ? undefined : note.trim() || null,
          items: reached.map(({ kind, id }) => ({ kind, id })),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(translateError(t, result.messageKey));

      const { moved, failed } = result as QueueMoveOutcome;
      if (moved > 0)
        toast.success(t("admin.queue.bulk.done", { count: moved }));
      if (failed.length > 0)
        toast.error(
          t("admin.queue.bulk.failed", {
            count: failed.length,
            reason: translateError(t, failed[0]?.messageKey),
          }),
        );
      setPending(null);
      // What went through leaves the selection; what did not stays ticked,
      // so the rows that need a second look are the ones already in hand.
      tick(failed.map(({ id }) => id));
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : translateError(t, undefined),
      );
      // Some rows may have moved before the answer went wrong: the page is
      // read again, so it shows them where they now are.
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  // Escape puts the boxes away, unless a dialog is open and wants it.
  const holding = active && pending === null;
  useEffect(() => {
    if (!holding) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) clear();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [holding, clear]);

  if (chosen.length === 0) return null;

  return (
    <>
      <div className={SELECTION_BAR}>
        <p className="mr-auto text-base font-medium tabular-nums">
          {t("admin.queue.selected", { count: chosen.length })}
        </p>
        <span className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {offered.map(({ move, count }) => (
            <Button
              key={move}
              size="lg"
              variant={move === "accept" ? "default" : "ghost"}
              disabled={busy}
              onClick={() => {
                setNote("");
                setPending(move);
              }}
            >
              {t(wording(move, chosen).label)}
              {/* Said when the move reaches only part of the selection. */}
              {count < chosen.length ? (
                <span className="tabular-nums opacity-70">{count}</span>
              ) : null}
            </Button>
          ))}
          <Button size="lg" variant="ghost" disabled={busy} onClick={clear}>
            {t("admin.queue.clearSelection")}
          </Button>
        </span>
      </div>

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setPending(null);
        }}
      >
        {pending ? (
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {t(wording(pending, reached).title, { count: reached.length })}
              </DialogTitle>
              {reached.length < chosen.length ? (
                <DialogDescription>
                  {t("admin.queue.bulk.onlySome", {
                    count: reached.length,
                    total: chosen.length,
                  })}
                </DialogDescription>
              ) : null}
            </DialogHeader>

            <ul className="bg-secondary/40 max-h-40 space-y-0.5 overflow-y-auto rounded-lg px-3 py-2 text-sm">
              {reached.map((row) => (
                <li key={row.id} className="truncate">
                  {row.title}
                </li>
              ))}
            </ul>

            {pending === "reopen" ? null : (
              <div className="space-y-2">
                <Label htmlFor="bulk-note">{t("admin.requests.note")}</Label>
                <Textarea
                  id="bulk-note"
                  value={note}
                  maxLength={500}
                  rows={3}
                  placeholder={t(NOTE_PLACEHOLDERS[pending])}
                  onChange={(event) => setNote(event.target.value)}
                />
                {pending === "accept" ? (
                  <p className="text-muted-foreground text-xs">
                    {t("admin.queue.bulk.keepNotes")}
                  </p>
                ) : null}
              </div>
            )}

            <DialogFooter>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => setPending(null)}
              >
                {t("common.back")}
              </Button>
              <Button disabled={busy} onClick={() => void run(pending)}>
                {busy ? <SpinnerIcon /> : null}
                {t(wording(pending, reached).title, { count: reached.length })}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
