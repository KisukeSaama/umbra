"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import {
  hasKeptDraft,
  NEW_NOTE,
  onKeptDraft,
} from "@/components/admin/announcements/draft";
import { BIG_BUTTON } from "@/components/admin/page-action";
import { PlusIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * The way to the composer, which says when a text is waiting there: a note
 * left halfway is found again without having to remember it.
 */
export function WriteButton({ href }: { href: string }) {
  const t = useTranslator();
  const waiting = useSyncExternalStore(
    onKeptDraft,
    () => hasKeptDraft(NEW_NOTE),
    () => false,
  );
  return (
    <Link
      href={href}
      className={cn(
        buttonVariants({ size: "lg" }),
        BIG_BUTTON,
        "max-sm:w-full",
      )}
    >
      {waiting ? null : <PlusIcon />}
      {t(
        waiting ? "admin.announcements.resume" : "admin.announcements.compose",
      )}
    </Link>
  );
}
