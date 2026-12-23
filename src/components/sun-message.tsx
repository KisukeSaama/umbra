import type { ReactNode } from "react";

import { UmbraFigure } from "@/components/brand";
import { SunArea } from "@/components/sun-area";
import { cn } from "@/lib/utils";

/**
 * A screen with one thing to say: the lake from edge to edge, the title, the way on,
 * and the dog.
 *
 * Alone it fills the glass. It has no slant of its own: inside the site the footer
 * comes up over its foot on the slant instead (`data-umbra-flush`), so the
 * area meets the black with no paper between them.
 *
 * No hook in it: the screen shown when the root layout threw uses it too.
 */
export function SunMessage({
  title,
  hint,
  above,
  alone = false,
  figureAlt = "",
  children,
}: {
  title: string;
  hint?: string;
  /** What stands over the title, the name of the site where no header does. */
  above?: ReactNode;
  /** The whole window, with no header over it and no footer under it. */
  alone?: boolean;
  figureAlt?: string;
  children: ReactNode;
}) {
  return (
    <SunArea edge="full" className="flex grow flex-col">
      <div
        data-umbra-flush={alone ? undefined : ""}
        data-umbra-alone={alone ? "" : undefined}
        className={cn(
          "umbra-container flex w-full grow flex-col lg:flex-row lg:gap-10",
          alone
            ? "min-h-dvh"
            : "pb-[calc(var(--umbra-slant)*0.6)] lg:min-h-[26rem]",
        )}
      >
        <div className="relative z-10 max-w-2xl flex-1 pt-12 pb-6 sm:pt-20 lg:my-auto lg:py-12">
          {above}
          <h1 className="umbra-title-1 text-balance">{title}</h1>
          {hint ? (
            <p className="mt-5 max-w-[40ch] text-lg text-pretty sm:text-xl">
              {hint}
            </p>
          ) : null}
          {children}
        </div>
        <UmbraFigure
          alt={figureAlt}
          preload
          sizes="(min-width: 1024px) 38rem, 16rem"
          className={cn(
            "mt-auto -mb-2 ml-auto lg:mt-0 lg:-mb-6 lg:self-end xl:mr-8",
            alone
              ? "w-52 sm:w-80 lg:w-[clamp(24rem,38vw,37rem)]"
              : // Held by the height left over the footer, so nothing scrolls.
                "w-40 sm:w-72 lg:w-[clamp(18rem,min(38vw,calc((100svh-22rem)*0.82)),37rem)]",
          )}
        />
      </div>
    </SunArea>
  );
}
