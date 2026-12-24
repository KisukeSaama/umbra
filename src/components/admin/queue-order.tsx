import Link from "@/components/link";

import { TOOL } from "@/components/admin/filters";
import {
  AccountsIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslator } from "@/lib/i18n/client";
import type { QueueOrder } from "@/lib/queue";
import { cn } from "@/lib/utils";

const ORDERS = {
  oldest: { key: "admin.queue.oldestFirst", icon: ArrowUpIcon },
  recent: { key: "admin.queue.newestFirst", icon: ArrowDownIcon },
  wanted: { key: "admin.queue.wanted", icon: AccountsIcon },
  title: { key: "admin.queue.titleAz", icon: ArrowUpIcon },
  "title-desc": { key: "admin.queue.titleZa", icon: ArrowDownIcon },
} as const;

/**
 * The order a queue is read in, as one button saying which it is.
 *
 * Chosen once in a while and read at a glance, so it does not take the width
 * of three options. On a phone, and on a small
 * desk where the pinned bar has one line, the glyph stands for the words. Where
 * the queue has columns their names do the sorting, and this steps aside. Each choice is a
 * plain link, so a sorted queue is an address like a filtered one.
 */
export function QueueOrderMenu({
  order,
  hrefs,
}: {
  order: QueueOrder;
  hrefs: Record<QueueOrder, string>;
}) {
  const t = useTranslator();
  const Icon = ORDERS[order].icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="lg"
            variant="ghost"
            className={cn(TOOL, "xl:hidden max-sm:w-11 max-sm:px-0")}
            aria-label={`${t("admin.queue.order")}: ${t(ORDERS[order].key)}`}
            title={t(ORDERS[order].key)}
          />
        }
      >
        <Icon />
        <span className="hidden md:max-lg:inline">{t(ORDERS[order].key)}</span>
        <ChevronDownIcon className="size-3 max-sm:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {(Object.keys(ORDERS) as QueueOrder[]).map((one) => {
          const Glyph = ORDERS[one].icon;
          return (
            <DropdownMenuItem
              key={one}
              className="px-2.5 py-1.5 pointer-coarse:min-h-11"
              render={
                <Link
                  href={hrefs[one]}
                  scroll={false}
                  aria-current={one === order ? "true" : undefined}
                />
              }
            >
              <Glyph />
              {t(ORDERS[one].key)}
              <CheckIcon
                className={cn("ml-auto", one !== order && "invisible")}
              />
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
