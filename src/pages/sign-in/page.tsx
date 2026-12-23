import { useShell } from "@/client/shell";
import { UmbraWordmark } from "@/components/brand";
import { PageTitle } from "@/components/page-title";
import { SignInFlow } from "@/components/sign-in-flow";
import { SunMessage } from "@/components/sun-message";
import { useTranslator } from "@/lib/i18n/client";

export default function SignInPage() {
  const t = useTranslator();
  const { devLogin } = useShell();

  return (
    <main className="flex-1">
      <PageTitle>{t("auth.title")}</PageTitle>
      <SunMessage
        alone
        title={t("brand.tagline")}
        figureAlt={t("brand.alt")}
        above={
          <UmbraWordmark
            forLabel={t("brand.for")}
            withMark={false}
            className="mb-8 sm:mb-12"
          />
        }
      >
        <SignInFlow devLoginEnabled={devLogin} />
      </SunMessage>
    </main>
  );
}
