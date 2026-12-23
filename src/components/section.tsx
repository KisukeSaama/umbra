import Link from "@/components/link";
import type { ReactNode } from "react";

import { ChevronRightIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * The one section heading used everywhere: a title, an optional link out, and
 * an optional aside on the right. Consistency here is most of what makes the
 * page feel calm.
 */
export function SectionHeading({
  title,
  href,
  aside,
  className,
}: {
  title: string;
  href?: string;
  aside?: ReactNode;
  className?: string;
}) {
  const heading = (
    <h2 className="umbra-heading-2 text-balance">
      {title}
      {href ? (
        <ChevronRightIcon
          className="text-muted-foreground ml-1.5 inline-block size-4 align-[-0.1em]"
          aria-hidden
        />
      ) : null}
    </h2>
  );

  return (
    <div
      className={cn(
        "mb-4 flex items-baseline justify-between gap-4",
        className,
      )}
    >
      {href ? (
        <Link
          href={href}
          className="focus-visible:ring-ring rounded-md underline-offset-4 outline-none hover:underline focus-visible:ring-3"
        >
          {heading}
        </Link>
      ) : (
        heading
      )}
      {aside ? (
        <div className="text-muted-foreground text-sm">{aside}</div>
      ) : null}
    </div>
  );
}
