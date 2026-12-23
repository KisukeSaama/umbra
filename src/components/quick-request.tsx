import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { ClockIcon, PlusIcon, SpinnerIcon } from "@/components/icons";
import { StateMark, StatePill } from "@/components/state-pill";
import { Button } from "@/components/ui/button";
import { useTranslator } from "@/lib/i18n/client";
import type { MediaKind } from "@/lib/providers/metadata";
import { cn } from "@/lib/utils";

const CHANGED = "umbra:request-changed";

type Changed = { key: string; requested: boolean };

/**
 * Asking for a title from its poster.
 *
 * It stands where the other cards say where they stand, so a rail explains
 * itself: this one is here, that one was asked for, this one can be. It is a
 * real button beside the card's link and never a label that looks like one, and
 * a press by mistake is taken back from the message that confirms it.
 *
 * The page is not read again after a press: the shelves are built from what a
 * member asked for, so a refresh would reorder them under the finger. The same
 * title on another shelf hears about it through a window event instead.
 */
export function QuickRequest({
  kind,
  providerId,
  title,
  look = "poster",
  asked = false,
  className,
}: {
  kind: MediaKind;
  providerId: string;
  title: string;
  /** On a poster, at the end of a line of text, or as the act of a screen. */
  look?: "poster" | "row" | "key";
  /** Already asked for, where the key keeps its place either way. */
  asked?: boolean;
  /** The size of the key, given by the screen it is the act of. */
  className?: string;
}) {
  const t = useTranslator();
  const [state, setState] = useState<"absent" | "sending" | "requested">(
    asked ? "requested" : "absent",
  );
  const key = `${kind}:${providerId}`;
  // The key is gone once it has worked: whoever pressed it is left on the answer
  // that took its place, not sent back to the top of the page.
  const pressed = useRef(false);
  function land(answer: HTMLElement | null) {
    if (answer && pressed.current) answer.focus({ preventScroll: true });
    if (answer) pressed.current = false;
  }

  useEffect(() => {
    function onChanged(event: Event) {
      const { detail } = event as CustomEvent<Changed>;
      if (detail.key === key) {
        setState(detail.requested ? "requested" : "absent");
      }
    }
    window.addEventListener(CHANGED, onChanged);
    return () => window.removeEventListener(CHANGED, onChanged);
  }, [key]);

  function announce(requested: boolean) {
    window.dispatchEvent(
      new CustomEvent<Changed>(CHANGED, { detail: { key, requested } }),
    );
  }

  async function cancel(requestId: string) {
    try {
      await request(`/api/requests/${requestId}`, { method: "DELETE" });
      announce(false);
      toast.success(t("status.requestCancelled"));
    } catch (error) {
      toast.error(requestError(t, error));
    }
  }

  async function ask() {
    pressed.current = true;
    setState("sending");
    try {
      const body = await request<{ requestId: string; joined: boolean }>(
        "/api/requests",
        { method: "POST", body: { kind, providerId } },
      );
      announce(true);
      toast.success(
        t(body.joined ? "status.requestJoined" : "status.requestSent"),
        {
          description: title,
          action: {
            label: t("common.cancel"),
            onClick: () => void cancel(body.requestId),
          },
        },
      );
    } catch (error) {
      pressed.current = false;
      setState("absent");
      toast.error(requestError(t, error));
    }
  }

  const Glyph = state === "sending" ? SpinnerIcon : PlusIcon;
  const label = `${t("status.request")} : ${title}`;

  if (look === "key")
    return state === "requested" ? (
      <span
        ref={land}
        tabIndex={-1}
        className={cn(
          "bg-foreground/12 flex items-center justify-center gap-2 font-medium",
          !asked && "umbra-turn",
          className,
        )}
      >
        <ClockIcon aria-hidden />
        {t("status.requestedShort")}
      </span>
    ) : (
      <Button
        size="lg"
        disabled={state === "sending"}
        aria-label={label}
        onClick={() => void ask()}
        className={className}
      >
        <Glyph aria-hidden />
        {t("status.request")}
      </Button>
    );

  if (look === "row") {
    if (state === "requested")
      return (
        <span ref={land} tabIndex={-1} className="inline-flex">
          <StateMark availability="requested" t={t} />
        </span>
      );
    return (
      <Button
        size="lg"
        disabled={state === "sending"}
        aria-label={label}
        onClick={() => void ask()}
        className="pointer-coarse:h-11"
      >
        <Glyph className="size-3.5" aria-hidden />
        {t("status.request")}
      </Button>
    );
  }

  return (
    // The poster's own frame, laid over the card, so the button sits on the
    // picture without being inside the link.
    <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
      {state === "requested" ? (
        // The key turns into the answer where it stands, in one fade.
        <div
          ref={land}
          tabIndex={-1}
          className={asked ? undefined : "umbra-turn"}
        >
          <StatePill availability="requested" t={t} />
        </div>
      ) : (
        // Orange words on paper among the dark pills of the others: it is the
        // one thing to press on each poster, and filled it was a row of lamps.
        // A finger is given the corner around it as well.
        <button
          type="button"
          disabled={state === "sending"}
          aria-label={label}
          onClick={() => void ask()}
          className="bg-lit text-lit-foreground ring-foreground/10 night:ring-0 ring-1 focus-visible:ring-foreground pointer-events-auto absolute top-2 left-2 flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold umbra-press outline-none before:absolute before:-inset-2 hover:brightness-108 focus-visible:ring-3"
        >
          <Glyph className="size-3.5" aria-hidden />
          {t("status.request")}
        </button>
      )}
    </div>
  );
}
