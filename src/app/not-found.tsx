import Link from "next/link";

import { SunMessage } from "@/components/sun-message";
import { buttonVariants } from "@/components/ui/button";
import { getTranslator } from "@/lib/i18n/server";

/** A wrong address. One way out, and it is the way home. */
export default async function NotFound() {
  const t = await getTranslator();

  return (
    <main className="flex-1">
      <SunMessage title={t("notFound.title")} hint={t("notFound.hint")} alone>
        <Link
          href="/"
          className={buttonVariants({
            className: "mt-8 h-13 rounded-xl px-6 text-base",
          })}
        >
          {t("common.home")}
        </Link>
      </SunMessage>
    </main>
  );
}
