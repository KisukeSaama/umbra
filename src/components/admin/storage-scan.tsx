"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { formatElapsed } from "@/components/admin/duration";
import { BIG_BUTTON } from "@/components/admin/page-action";
import { SpinnerIcon, SyncIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/format";
import { translateError } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";

/**
 * Measuring the disk, watched rather than waited for.
 *
 * The walk takes minutes, which an ordinary button holding its "busy" flag in
 * its own state cannot follow. Navigate away and that state is gone with the
 * component: the button comes back pressable while the walk is
 * still running, and pressing it starts a second one.
 *
 * So the truth lives on the server, in the run the step records, and this only
 * reads it. The state arrives with the page, is polled while the walk runs, and
 * the page refreshes itself once when it ends. Coming back to this page an hour
 * later, from another browser, shows exactly the same thing.
 */

export type ScanState = {
  running: boolean;
  startedAt: string | null;
  progress: { items: number; bytes?: number; where?: string } | null;
};

/** Often enough to feel live, rarely enough to be nothing on a database. */
const POLL_MS = 2000;

export function StorageScan({
  initial,
  measured,
  quiet = false,
}: {
  initial: ScanState;
  /** When the last measure was taken, said beside the button that takes one. */
  measured?: { label: string; detail: string };
  /** Beside the measure it repeats, rather than in the place of one. */
  quiet?: boolean;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();

  const [state, setState] = useState(initial);
  const [starting, setStarting] = useState(false);
  // Null until the clock has ticked here: read while rendering, it would be one
  // second on the server and another in the browser, and the two must match.
  const [now, setNow] = useState<number | null>(null);

  // The state that came with the page wins over anything polled before it: a
  // refresh after a walk ends must not be overwritten by an in-flight answer.
  const [shownFor, setShownFor] = useState(initial);
  if (shownFor !== initial) {
    setShownFor(initial);
    setState(initial);
  }

  useEffect(() => {
    if (!state.running) return;
    let cancelled = false;
    // A walk that ends must refresh the page once, and only once: the new tree
    // is a server render away, and two polls can be in flight when it lands.
    let ended = false;

    const tick = async () => {
      try {
        const response = await fetch("/api/admin/storage/scan");
        if (!response.ok || cancelled) return;
        const next = (await response.json()) as ScanState;
        if (cancelled) return;
        setState(next);
        if (!next.running && !ended) {
          ended = true;
          toast.success(t("admin.storage.scanDone"));
          router.refresh();
        }
      } catch {
        // A poll that fails changes nothing: the next one is two seconds away,
        // and the page is still showing the last thing known to be true.
      }
    };

    const poll = setInterval(() => void tick(), POLL_MS);
    // The elapsed time is its own beat, so the seconds keep counting between
    // two answers from the server.
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelled = true;
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [state.running, router, t]);

  async function start() {
    setStarting(true);
    try {
      const response = await fetch("/api/admin/storage/scan", {
        method: "POST",
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(translateError(locale, body.messageKey));

      setState({
        running: true,
        startedAt: new Date().toISOString(),
        progress: null,
      });
      toast.success(t("admin.storage.scanStarted"));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : translateError(locale, undefined),
      );
    } finally {
      setStarting(false);
    }
  }

  if (!state.running)
    return (
      <>
        {measured ? (
          <span
            title={measured.detail}
            className="text-muted-foreground text-sm tabular-nums max-sm:order-1"
          >
            {measured.label}
          </span>
        ) : null}
        <Button
          size="lg"
          variant={quiet ? "ghost" : "default"}
          className={BIG_BUTTON}
          disabled={starting}
          onClick={() => void start()}
        >
          {starting ? <SpinnerIcon /> : <SyncIcon />}
          {t("admin.storage.measure")}
        </Button>
      </>
    );

  const elapsed =
    state.startedAt && now !== null
      ? Math.max(0, now - new Date(state.startedAt).getTime())
      : null;
  const progress = state.progress;

  return (
    <div
      role="status"
      className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm lg:self-center"
    >
      <span className="flex items-center gap-2 font-medium">
        <SpinnerIcon className="text-primary" />
        {t("admin.storage.scanning")}
      </span>
      <span
        className="text-muted-foreground tabular-nums"
        title={
          progress?.where
            ? t("admin.storage.scanRoot", { label: progress.where })
            : undefined
        }
      >
        {[
          progress
            ? t("admin.storage.scanProgress", { count: progress.items })
            : null,
          progress?.bytes ? formatBytes(progress.bytes, locale) : null,
          elapsed === null
            ? null
            : t("admin.storage.scanElapsed", {
                value: formatElapsed(elapsed, t),
              }),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </div>
  );
}
