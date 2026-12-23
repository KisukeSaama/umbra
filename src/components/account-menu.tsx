"use client";

import { PersonIcon, SignOutIcon } from "@/components/icons";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { request, requestError } from "@/components/client-api";
import { Button } from "@/components/ui/button";
import {
  setTextSize,
  type TextSize,
  useTextSize,
} from "@/components/text-size";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LOCALES, type Locale } from "@/lib/i18n";
import { useLocale, useTranslator } from "@/lib/i18n/client";

/**
 * One height and one edge for every line of the menu. The choices carry their
 * word alone: a glyph beside three of them and none beside the rest gave the
 * column two left edges.
 */
const ROW = "px-2.5 py-1.5 pointer-coarse:py-2.5";
const GROUP = "px-2.5 pt-2 pb-1 font-normal";

/**
 * Everything about "you" lives here: who you are, how the site looks, and the
 * way out. The header stays a navigation bar and nothing else.
 */
export function AccountMenu({
  username,
  role,
  localeOverride,
}: {
  username: string;
  role: "member" | "assistant" | "admin";
  /** The language picked by hand, or `null` while the browser decides. */
  localeOverride: Locale | null;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const textSize = useTextSize();
  const [signingOut, setSigningOut] = useState(false);
  const [language, setLanguage] = useState<Locale | "auto">(
    localeOverride ?? "auto",
  );
  const [, startRefresh] = useTransition();

  const themes = [
    { value: "system", label: t("nav.theme.system") },
    { value: "light", label: t("nav.theme.light") },
    { value: "dark", label: t("nav.theme.dark") },
  ];

  const textSizes: { value: TextSize; label: string }[] = [
    { value: "default", label: t("nav.textSize.default") },
    { value: "large", label: t("nav.textSize.large") },
  ];

  const languages: { value: Locale | "auto"; label: string }[] = [
    { value: "auto", label: t("nav.language.auto") },
    ...LOCALES.map((locale) => ({
      value: locale,
      label: t(`nav.language.${locale}`),
    })),
  ];

  /**
   * The choice is a cookie, so the server re-renders in the new language on
   * the refresh that follows. The menu updates first: waiting for the round
   * trip would make the click feel ignored.
   */
  function chooseLanguage(value: Locale | "auto") {
    const previous = language;
    setLanguage(value);
    startRefresh(async () => {
      try {
        await request("/api/locale", {
          method: "POST",
          body: { locale: value },
        });
        router.refresh();
      } catch (error) {
        setLanguage(previous);
        toast.error(requestError(locale, error));
      }
    });
  }

  /**
   * The way out.
   *
   * A logout that is refused or never answered must not leave the item
   * disabled on an unhandled rejection, as though the menu were still
   * leaving. The session is only gone when the server says so: until
   * then nothing moves and the refusal is said out loud.
   */
  async function signOut() {
    setSigningOut(true);
    try {
      await request("/api/auth/logout", { method: "POST" });
      router.replace("/sign-in");
      router.refresh();
    } catch (error) {
      setSigningOut(false);
      toast.error(requestError(locale, error));
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="group focus-visible:ring-ring/50 flex size-10 shrink-0 items-center justify-center rounded-full outline-none max-sm:-mr-1.5 focus-visible:ring-3 pointer-coarse:size-11"
        aria-label={username}
      >
        {/* Small to the eye and a finger wide to the hand. */}
        <span className="bg-foreground/10 group-hover:bg-foreground/15 group-aria-expanded:bg-foreground/15 flex size-8 items-center justify-center rounded-full text-sm font-semibold transition-colors">
          {username.slice(0, 1).toUpperCase() || <PersonIcon />}
        </span>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuLabel className="text-foreground flex flex-col gap-0.5 px-2.5 py-2 text-base font-semibold">
          <span className="truncate">{username}</span>
          {role !== "member" ? (
            <span className="text-muted-foreground text-xs font-normal">
              {t(`admin.accounts.role.${role}`)}
            </span>
          ) : null}
        </DropdownMenuLabel>

        <DropdownMenuSeparator className="-mx-1.5" />
        {/* Picking a look keeps the menu open: the change is visible behind it,
            and a second pick is one click away rather than three. */}
        <DropdownMenuRadioGroup
          value={theme ?? "system"}
          onValueChange={(value) => setTheme(String(value))}
        >
          <DropdownMenuGroupLabel className={GROUP}>
            {t("nav.theme")}
          </DropdownMenuGroupLabel>
          {themes.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick={false}
              className={ROW}
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator className="-mx-1.5" />
        {/* Reading size sits with the look: the menu stays open here too, so
            the change is read on the page behind it before it is kept. */}
        <DropdownMenuRadioGroup
          value={textSize}
          onValueChange={(value) => setTextSize(value as TextSize)}
        >
          <DropdownMenuGroupLabel className={GROUP}>
            {t("nav.textSize")}
          </DropdownMenuGroupLabel>
          {textSizes.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick={false}
              className={ROW}
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator className="-mx-1.5" />
        {/* Detection reads the browser, and a browser set up in the wrong
            language would otherwise leave no way out. */}
        <DropdownMenuRadioGroup
          value={language}
          onValueChange={(value) => chooseLanguage(value as Locale | "auto")}
        >
          <DropdownMenuGroupLabel className={GROUP}>
            {t("nav.language")}
          </DropdownMenuGroupLabel>
          {languages.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick={false}
              className={ROW}
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator className="-mx-1.5" />
        <DropdownMenuItem
          className={ROW}
          disabled={signingOut}
          onClick={() => void signOut()}
        >
          <SignOutIcon />
          {t("nav.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Kept next to the menu so the header can stay a server component. */
export function SignInButton() {
  const t = useTranslator();
  return (
    <Button size="sm" variant="secondary" render={<a href="/sign-in" />}>
      {t("auth.signIn")}
    </Button>
  );
}
