"use client";

import Link from "next/link";
import { useEffect } from "react";

import { UmbraMark } from "@/components/brand";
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
    <main className="umbra-glow flex min-h-dvh flex-col items-center justify-center px-4 py-16 text-center">
      <UmbraMark className="mb-6 size-16" />
      <h1 className="text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
        {t("error.title")}
      </h1>
      <p className="text-muted-foreground mt-3 max-w-md text-base text-balance">
        {t("error.hint")}
      </p>
      <div className="mt-8 flex gap-2">
        <Button onClick={reset}>{t("common.retry")}</Button>
        <Link href="/" className={buttonVariants({ variant: "secondary" })}>
          {t("common.home")}
        </Link>
      </div>
    </main>
  );
}
