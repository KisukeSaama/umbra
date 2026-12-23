"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { SpinnerIcon } from "@/components/icons";
import type { TranslationKey } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";

/**
 * Taking back one's own gesture, on the follow-up page.
 *
 * The same button for a request and for a report, because they are the same
 * shape: a member undoes what they asked for as long as nobody has acted on
 * it. Which moves are legal is decided by the domain, so a stale page shows a
 * refusal rather than writing anything.
 *
 * Drawn as a word rather than as a key: the line it sits on is there to be
 * read, and a row of boxes saying "cancel" was the loudest thing in the list.
 * The press area is still a finger tall, and the title is in its name for a
 * reader who hears the button without the line.
 */
export function WithdrawButton({
  endpoint,
  label,
  done,
  title,
}: {
  endpoint: string;
  label: TranslationKey;
  done: TranslationKey;
  /** What is being taken back. */
  title: string;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();
  const [sending, setSending] = useState(false);

  async function send() {
    setSending(true);
    try {
      await request(endpoint, { method: "DELETE" });
      toast.success(t(done));
      router.refresh();
    } catch (error) {
      toast.error(requestError(locale, error));
    } finally {
      setSending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void send()}
      disabled={sending}
      aria-label={`${t(label)} : ${title}`}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 decoration-foreground/25 hover:decoration-foreground -mx-2 -my-3 inline-flex items-center gap-1.5 rounded-md px-2 py-3 text-sm underline underline-offset-4 transition-colors outline-none focus-visible:ring-3 disabled:opacity-50"
    >
      {sending ? <SpinnerIcon className="size-3.5" /> : null}
      {t(label)}
    </button>
  );
}
