import Image from "next/image";

import type { MemberShare } from "@/lib/domain/journal";
import type { Locale, Translator } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * What this member's taking part came to, in one sentence.
 *
 * Shown to them alone and only once there is something to say: the point is
 * that asking and answering have an effect, not that anybody is keeping score,
 * so there is no figure set large and nothing to compare it with.
 */
export function ShareLine({
  share,
  t,
  locale,
  className,
}: {
  share: MemberShare;
  t: Translator;
  locale: Locale;
  className?: string;
}) {
  const parts = [
    { key: "news.share.titles", count: share.titles },
    { key: "news.share.votes", count: share.votes },
  ] as const;
  const list = parts
    .filter(({ count }) => count > 0)
    .map(({ key, count }) => t(key, { count }));
  if (list.length === 0) return null;

  return (
    <div className={cn("flex items-center gap-5", className)}>
      {share.posters.length > 0 ? (
        <div className="flex shrink-0 -space-x-5" aria-hidden>
          {share.posters.map((src, index) => (
            <Image
              key={src}
              src={src}
              alt=""
              width={48}
              height={72}
              className={cn(
                "ring-background h-18 w-12 rounded-md object-cover ring-3",
                index % 2 === 0 ? "-rotate-3" : "rotate-3",
              )}
            />
          ))}
        </div>
      ) : null}
      <p className="max-w-[46ch] text-lg leading-snug text-pretty">
        {t("news.share", { list: new Intl.ListFormat(locale).format(list) })}
      </p>
    </div>
  );
}
