import Link from "@/components/link";

import { TOOL } from "@/components/admin/filters";
import {
  CheckIcon,
  ChevronDownIcon,
  FilterIcon,
  MovieIcon,
  SeriesIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslator } from "@/lib/i18n/client";
import { QUEUE_KINDS, type QueueKind } from "@/lib/queue";
import { cn } from "@/lib/utils";

const KINDS = {
  all: { key: "admin.queue.kind.all", icon: FilterIcon },
  movie: { key: "admin.queue.kind.movie", icon: MovieIcon },
  tv: { key: "admin.queue.kind.tv", icon: SeriesIcon },
} as const;

/**
 * Films, series or both, as one button saying which.
 *
 * A menu rather than a second track beside the stages: the pinned bar has one
 * line, and the stages and the search already share it. While it narrows the
 * list it is ink, as a chosen filter is, so rows left out are never a surprise.
 * Where the bar is short of room the glyph stands for the words. Each choice is
 * a plain link, like the stages and the order.
 */
export function QueueKindMenu({
  kind,
  hrefs,
}: {
  kind: QueueKind;
  hrefs: Record<QueueKind, string>;
}) {
  const t = useTranslator();
  const Icon = KINDS[kind].icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="lg"
            variant={kind === "all" ? "ghost" : "ink"}
            className={cn(TOOL, "max-sm:w-11 max-sm:px-0")}
            aria-label={`${t("admin.queue.kind")}: ${t(KINDS[kind].key)}`}
            title={t(KINDS[kind].key)}
          />
        }
      >
        <Icon />
        <span className="hidden md:max-lg:inline 2xl:inline">
          {t(KINDS[kind].key)}
        </span>
        <ChevronDownIcon className="hidden size-3 md:max-lg:block 2xl:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {QUEUE_KINDS.map((one) => {
          const Glyph = KINDS[one].icon;
          return (
            <DropdownMenuItem
              key={one}
              className="px-2.5 py-1.5 pointer-coarse:min-h-11"
              render={
                <Link
                  href={hrefs[one]}
                  scroll={false}
                  aria-current={one === kind ? "true" : undefined}
                />
              }
            >
              <Glyph />
              {t(KINDS[one].key)}
              <CheckIcon
                className={cn("ml-auto", one !== kind && "invisible")}
              />
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
