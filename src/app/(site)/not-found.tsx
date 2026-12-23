import Link from "next/link";

import { SunMessage } from "@/components/sun-message";
import { buttonVariants } from "@/components/ui/button";
import { getTranslator } from "@/lib/i18n/server";

/**
 * A wrong address inside the community, which is not the same thing as a wrong
 * address on the site.
 *
 * Without this file, `notFound()` from a page under this layout renders the
 * root screen, outside the gate: the header, the nav and the way to anywhere
 * else vanish along with the title that does not exist. The same words are
 * said here, inside the layout, so a member who followed a stale link is still
 * somewhere.
 */
export default async function SiteNotFound() {
  const t = await getTranslator();

  return (
    <SunMessage title={t("notFound.title")} hint={t("notFound.hint")}>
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
