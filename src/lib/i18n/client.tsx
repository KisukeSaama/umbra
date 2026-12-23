import { createContext, useContext, useMemo, type ReactNode } from "react";

import {
  createTranslator,
  DEFAULT_SERVER_NAME,
  type Locale,
  type Translator,
} from "@/lib/i18n";

/**
 * Language for the interface.
 *
 * The server detected it once; the provider carries it down so no component has
 * to guess or re-detect.
 */
const LocaleContext = createContext<Locale>("en");
/** The name of the Plex server, read from the environment on the server side. */
const ServerNameContext = createContext(DEFAULT_SERVER_NAME);

export function LocaleProvider({
  locale,
  serverName,
  children,
}: {
  locale: Locale;
  serverName: string;
  children: ReactNode;
}) {
  return (
    <LocaleContext.Provider value={locale}>
      <ServerNameContext.Provider value={serverName}>
        {children}
      </ServerNameContext.Provider>
    </LocaleContext.Provider>
  );
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useTranslator(): Translator {
  const locale = useLocale();
  const server = useContext(ServerNameContext);
  return useMemo(() => createTranslator(locale, server), [locale, server]);
}

/** Both at once, for a component that also formats dates or numbers. */
export function useI18n(): { t: Translator; locale: Locale } {
  return { t: useTranslator(), locale: useLocale() };
}
