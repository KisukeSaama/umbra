import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { UmbraWordmark } from "@/components/brand";
import { SignInFlow } from "@/components/sign-in-flow";
import { SunMessage } from "@/components/sun-message";
import { currentAccount } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("auth.title") };
}

export default async function SignInPage() {
  const account = await currentAccount();
  if (account) redirect("/");

  const t = await getTranslator();

  return (
    <main className="flex-1">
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
        <SignInFlow
          devLoginEnabled={env().DEV_LOGIN && env().NODE_ENV !== "production"}
        />
      </SunMessage>
    </main>
  );
}
