import { useEffect } from "react";

import { useTranslator } from "@/lib/i18n/client";
import type { TranslationKey } from "@/lib/i18n";

/** What the tab says. A page that names nothing leaves it to the application. */
export function PageTitle({ children }: { children: string }) {
  useEffect(() => {
    document.title = `${children} - Umbra`;
    return () => {
      document.title = "Umbra";
    };
  }, [children]);
  return null;
}

/** The same for a section of the workspace. */
export function AdminTitle({ section }: { section: TranslationKey }) {
  const t = useTranslator();
  return <PageTitle>{t("meta.admin", { section: t(section) })}</PageTitle>;
}
