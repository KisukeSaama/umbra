import Link from "next/link";

import { UmbraMark } from "@/components/brand";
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
    <div className="umbra-container flex min-h-[50vh] flex-col items-center justify-center px-4 py-16 text-center">
      <UmbraMark className="mb-6 size-16" />
      <h1 className="text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
        {t("notFound.title")}
      </h1>
      <p className="text-muted-foreground mt-3 max-w-md text-base text-balance">
        {t("notFound.hint")}
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-8" })}>
        {t("common.home")}
      </Link>
    </div>
  );
}
