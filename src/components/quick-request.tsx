"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { PlusIcon, SpinnerIcon } from "@/components/icons";
import { StatePill } from "@/components/state-pill";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import type { MediaKind } from "@/lib/providers/metadata";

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
}: {
  kind: MediaKind;
  providerId: string;
  title: string;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const [state, setState] = useState<"absent" | "sending" | "requested">(
    "absent",
  );
  const key = `${kind}:${providerId}`;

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
      toast.error(requestError(locale, error));
    }
  }

  async function ask() {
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
      setState("absent");
      toast.error(requestError(locale, error));
    }
  }

  return (
    // The poster's own frame, laid over the card, so the button sits at the
    // foot of the picture without being inside the link.
    <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
      {state === "requested" ? (
        <StatePill availability="requested" t={t} />
      ) : (
        <button
          type="button"
          disabled={state === "sending"}
          aria-label={`${t("status.request")} : ${title}`}
          onClick={() => void ask()}
          className="focus-visible:ring-ring/50 pointer-events-auto absolute bottom-1.5 left-1.5 flex h-7 items-center gap-1 rounded-md bg-[oklch(0.95_0.008_85)] px-2 text-xs font-medium text-[oklch(0.24_0.012_265)] transition-colors outline-none hover:bg-[oklch(0.99_0.004_85)] focus-visible:ring-3 active:translate-y-px pointer-coarse:h-9 pointer-coarse:px-2.5"
        >
          {state === "sending" ? (
            <SpinnerIcon className="size-3" />
          ) : (
            <PlusIcon className="size-3" aria-hidden />
          )}
          {t("status.request")}
        </button>
      )}
    </div>
  );
}
