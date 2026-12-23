"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import {
  CheckIcon,
  CircleHalfIcon,
  PlayIcon,
  SpinnerIcon,
} from "@/components/icons";
import { PlexLink } from "@/components/open-plex";
import { ReportFlow } from "@/components/report-flow";
import { StepBar } from "@/components/step-bar";
import { Button, buttonVariants } from "@/components/ui/button";
import type { RequestStatus } from "@/lib/db/schema";
import { isOnServer, type Availability } from "@/lib/domain/availability";
import type { AlternateCut } from "@/lib/domain/cuts";
import { useTranslator } from "@/lib/i18n/client";
import type { MediaKind } from "@/lib/providers/metadata";
import { REQUEST_STEPS } from "@/lib/requests";
import { cn } from "@/lib/utils";

/** The one thing to do: the width of a phone, and a clear size on a desk. */
const MAIN_KEY = "h-13 w-full rounded-xl px-8 text-lg sm:w-auto [&_svg]:size-5";

/**
 * What a member can do about a title, and never more than the state allows.
 *
 * A title that is not here can be asked for. A title that is here can be
 * reported. A series that is here without being all there is the third case,
 * and it says so here rather than passing for whole.
 *
 * What is missing is asked for one season down, on the line that shows the
 * gap, and nowhere else: an ask for the series as a whole sat here too, saying
 * the same thing in other words, and a member could send both for the very
 * same shortfall.
 *
 * A title somebody else has already asked for is not a dead end: the member
 * can ask for it too, which joins that request rather than opening a second
 * one, and from then on they hear about it like whoever asked first.
 *
 * A request the administration put off until there is room says so, to whoever
 * is waiting on it and to whoever finds it: joining is still offered, since it
 * is how the administration knows which title to fetch first once there is.
 */
export function TitleActions({
  kind,
  providerId,
  title,
  availability,
  followed = null,
  waiting = 0,
  alternateCut = null,
  crowded = false,
  removedOn = null,
  postponed = false,
  plex = null,
  trailer = null,
}: {
  kind: MediaKind;
  providerId: string;
  title: string;
  availability: Availability;
  /** The live request this member is waiting on for the title, if any. */
  followed?: { id: string; status: RequestStatus } | null;
  /** How many members wait on the live request for it, 0 when there is none. */
  waiting?: number;
  /** The re-cut the server holds it in, so the report says only what applies. */
  alternateCut?: AlternateCut | null;
  /** The server is nearly full: said under the ask, and nowhere louder. */
  crowded?: boolean;
  /** When the title last left the server, already written for the reader. */
  removedOn?: string | null;
  /** The live request for it was put off until there is room. */
  postponed?: boolean;
  /** Where to watch it, when it is here. */
  plex?: { web: string; app: string } | null;
  /** Its trailer, when it has one: beside what to do, never instead of it. */
  trailer?: ReactNode;
}) {
  const t = useTranslator();
  const router = useRouter();

  const [state, setState] = useState<Availability>(availability);
  const [sending, setSending] = useState(false);
  /**
   * The request this member is waiting on, as the page read it and as the
   * last call left it. Leaving is offered only while nobody has acted on it,
   * which the domain checks again anyway.
   */
  const [own, setOwn] = useState(followed);
  const [cancelling, setCancelling] = useState(false);

  async function ask() {
    setSending(true);
    try {
      const body = await request<{
        requestId: string;
        status: RequestStatus;
        joined: boolean;
      }>("/api/requests", {
        method: "POST",
        body: { kind, providerId },
      });
      setOwn({ id: body.requestId, status: body.status });
      setState("requested");
      toast.success(
        t(body.joined ? "status.requestJoined" : "status.requestSent"),
      );
      router.refresh();
    } catch (error) {
      toast.error(requestError(t, error));
    } finally {
      setSending(false);
    }
  }

  async function cancel() {
    if (!own) return;
    setCancelling(true);
    try {
      const body = await request<{ removed: boolean }>(
        `/api/requests/${own.id}`,
        { method: "DELETE" },
      );
      setOwn(null);
      // Others still waiting keep the request alive, and the title with it.
      if (body.removed) setState("absent");
      toast.success(t("status.requestCancelled"));
      router.refresh();
    } catch (error) {
      toast.error(requestError(t, error));
    } finally {
      setCancelling(false);
    }
  }

  if (isOnServer(state)) {
    const partial = state === "partial";
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-lg font-medium">
          {partial ? (
            <CircleHalfIcon />
          ) : (
            <CheckIcon className="text-primary" />
          )}
          {t(partial ? "title.onServerPartly" : "title.onServer")}
        </p>
        {/* It is here, so the thing to do is watch it. Saying that something
            is wrong with it comes second, and quieter. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {plex ? (
            <PlexLink
              web={plex.web}
              app={plex.app}
              className={cn(buttonVariants({ size: "lg" }), MAIN_KEY)}
            >
              <PlayIcon />
              {t("title.openPlex")}
            </PlexLink>
          ) : null}
          {trailer}
          <ReportFlow
            variant="ghost"
            preset={{ kind, providerId, title, alternateCut }}
          />
        </div>
      </div>
    );
  }

  if (state === "requested" && own) {
    const reached = (REQUEST_STEPS as readonly string[]).indexOf(own.status);
    return (
      <div className="max-w-lg space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-medium">{t("title.yourRequest")}</p>
          {reached >= 0 ? (
            <p className="text-base">
              {t(`activity.timeline.${REQUEST_STEPS[reached]}`)}
            </p>
          ) : null}
        </div>
        {/* Put off, it stands on no step, so none is drawn: only the reason. */}
        {reached >= 0 ? (
          <StepBar reached={reached} total={REQUEST_STEPS.length} />
        ) : null}
        {postponed ? (
          <p className="text-muted-foreground text-base">
            {t("title.postponedForYou")}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/activity"
            className={cn(
              buttonVariants({ variant: "ink" }),
              "h-12 rounded-xl px-5 text-base",
            )}
          >
            {t("nav.activity")}
          </Link>
          {trailer}
          {own.status === "requested" ? (
            <Button
              variant="ghost"
              className="h-12 rounded-xl px-5 text-base"
              onClick={() => void cancel()}
              disabled={cancelling}
            >
              {cancelling ? <SpinnerIcon /> : null}
              {cancelling ? t("status.cancelling") : t("title.cancelRequest")}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  // The one thing to do on the page takes the width of a phone, where a thumb
  // lands on it without aiming; a cursor gets the ordinary size.
  const button = (
    <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-2">
      <Button
        size="lg"
        onClick={() => void ask()}
        disabled={sending}
        className={MAIN_KEY}
      >
        {sending ? <SpinnerIcon /> : null}
        {sending
          ? t("status.requesting")
          : t(kind === "movie" ? "title.requestMovie" : "title.requestSeries")}
      </Button>
      {trailer}
    </div>
  );

  // What goes under the ask, each a quiet line: that somebody is already
  // waiting, which makes joining worth it; that the title was here once; that
  // the server is short of room. Never a banner, never a reason not to ask.
  const notes = [
    state === "requested" && postponed ? t("title.postponed") : null,
    state === "requested" && waiting > 0
      ? t("title.waiting", { count: waiting })
      : null,
    state === "absent" && removedOn
      ? t("title.removedBefore", { date: removedOn })
      : null,
    crowded ? t("title.crowded") : null,
  ].filter((note): note is string => note !== null);

  if (notes.length === 0) return button;

  return (
    <div className="flex flex-col items-start gap-3">
      {button}
      {notes.map((note) => (
        <p key={note} className="text-foreground/80 max-w-prose text-base">
          {note}
        </p>
      ))}
    </div>
  );
}
