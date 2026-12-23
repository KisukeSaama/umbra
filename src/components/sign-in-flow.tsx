"use client";

import { ExternalLinkIcon, SpinnerIcon } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { translateError } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";

/**
 * Plex PIN sign-in.
 *
 * Umbra opens a pin, the visitor confirms it on plex.tv, and this component
 * polls until the answer comes back. The Plex token never reaches the browser:
 * the server reads the account id with it and drops it.
 */
type Phase = "idle" | "waiting" | "denied";

const POLL_INTERVAL_MS = 2500;

export function SignInFlow({ devLoginEnabled }: { devLoginEnabled: boolean }) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("idle");
  const [pin, setPin] = useState<{
    pinId: string;
    code: string;
    authorizeUrl: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [devUsername, setDevUsername] = useState("dev");
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
  }, []);

  async function start() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/plex/pin", { method: "POST" });
      const body = await response.json();
      if (!response.ok)
        throw new Error(translateError(locale, body.messageKey));

      setPin(body);
      setPhase("waiting");
      window.open(body.authorizeUrl, "_blank", "noopener,noreferrer");
      schedulePoll(body.pinId);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : translateError(locale, undefined),
      );
    } finally {
      setBusy(false);
    }
  }

  function schedulePoll(pinId: string) {
    pollTimer.current = setTimeout(() => void claim(pinId), POLL_INTERVAL_MS);
  }

  async function claim(pinId: string) {
    try {
      const response = await fetch("/api/auth/plex/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinId }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(translateError(locale, body.messageKey));

      if (body.status === "waiting") {
        schedulePoll(pinId);
        return;
      }
      if (body.status === "denied") {
        setPhase("denied");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      setPhase("idle");
      setPin(null);
      toast.error(
        error instanceof Error
          ? error.message
          : translateError(locale, undefined),
      );
    }
  }

  async function devLogin() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: devUsername, admin: true }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(translateError(locale, body.messageKey));

      router.replace("/");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : translateError(locale, undefined),
      );
    } finally {
      setBusy(false);
    }
  }

  if (phase === "denied") {
    return (
      <div className="mt-8 max-w-md space-y-3">
        <p className="font-heading text-3xl leading-tight text-balance">
          {t("auth.notMember")}
        </p>
        <p className="text-muted-foreground text-base text-pretty">
          {t("auth.notMemberHint")}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8 max-w-md space-y-8 sm:mt-10">
      {phase === "idle" ? (
        <div className="space-y-5">
          <Button
            className="h-14 w-full rounded-xl px-8 text-lg pointer-coarse:h-14 sm:w-auto"
            onClick={() => void start()}
            disabled={busy}
          >
            {busy ? <SpinnerIcon /> : null}
            {t("auth.signIn")}
          </Button>
          {/* What the button does, before it does it: a tab opening on its own
              is a surprise to anyone who has not done this before. */}
          <p className="text-base text-pretty">
            {t("auth.beforeSignIn")} {t("auth.subtitle")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="umbra-paper bg-card text-foreground rounded-2xl px-6 py-5 text-center">
            <p className="text-muted-foreground text-sm">{t("auth.code")}</p>
            {/* The tracking adds a space after the last letter as well; the
                indent puts the word back in the middle. */}
            <p className="mt-1 indent-[0.3em] font-mono text-5xl tracking-[0.3em]">
              {pin?.code}
            </p>
          </div>

          <p className="flex items-center gap-2 py-1 text-base">
            <SpinnerIcon />
            {t("auth.waiting")}
          </p>

          <Button
            className="h-13 w-full rounded-xl text-base pointer-coarse:h-13"
            render={
              <a
                href={pin?.authorizeUrl}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <ExternalLinkIcon />
            {t("auth.openPlex")}
          </Button>

          <Button
            variant="ghost"
            className="h-12 w-full rounded-xl text-base pointer-coarse:h-12"
            onClick={() => {
              if (pollTimer.current) clearTimeout(pollTimer.current);
              setPhase("idle");
              setPin(null);
            }}
          >
            {t("auth.restart")}
          </Button>
        </div>
      )}

      {devLoginEnabled ? (
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">{t("auth.devLogin")}</p>
          <div className="flex gap-2">
            <Input
              value={devUsername}
              onChange={(event) => setDevUsername(event.target.value)}
              aria-label={t("auth.devLogin")}
            />
            <Button
              variant="secondary"
              onClick={() => void devLogin()}
              disabled={busy}
            >
              {t("auth.title")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
