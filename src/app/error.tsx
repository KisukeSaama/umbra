"use client";

import Link from "next/link";
import { useEffect } from "react";

import { SunMessage } from "@/components/sun-message";
import { Button, buttonVariants } from "@/components/ui/button";
import { useTranslator } from "@/lib/i18n/client";

/**
 * Something threw while rendering. The detail goes to the server log, never to
 * the screen: a member has nothing to do with a stack trace.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslator();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex-1">
      <SunMessage title={t("error.title")} hint={t("error.hint")} alone>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button className="h-13 rounded-xl px-6 text-base" onClick={reset}>
            {t("common.retry")}
          </Button>
          <Link
            href="/"
            className={buttonVariants({
              variant: "ghost",
              className: "h-13 rounded-xl px-6 text-base",
            })}
          >
            {t("common.home")}
          </Link>
        </div>
      </SunMessage>
    </main>
  );
}
