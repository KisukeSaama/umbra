import Link from "@/components/link";

import { SunMessage } from "@/components/sun-message";
import { buttonVariants } from "@/components/ui/button";
import { useTranslator } from "@/lib/i18n/client";

/**
 * An address that names nothing, or a title the provider does not know.
 *
 * Said inside the layout, so a member who followed a stale link still has the
 * header, the nav and the way to anywhere else.
 */
export default function NotFoundPage() {
  const t = useTranslator();

  return (
    <SunMessage
      title={t("notFound.title")}
      hint={t("notFound.hint")}
      pose="sniff"
    >
      <Link
        href="/"
        className={buttonVariants({
          className: "mt-8 h-13 rounded-xl px-6 text-base",
        })}
      >
        {t("common.home")}
      </Link>
    </SunMessage>
  );
}
