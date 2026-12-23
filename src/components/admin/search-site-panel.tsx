"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { ROW_BUTTON, RowActions } from "@/components/admin/row-actions";
import { SearchedAddress } from "@/components/admin/sites/searched-address";
import { SiteForm } from "@/components/admin/sites/site-form";
import { BIG_BUTTON, PageAction } from "@/components/admin/page-action";
import { request, requestError } from "@/components/client-api";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ExternalLinkIcon,
  PlusIcon,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useLocale, useTranslator } from "@/lib/i18n/client";
import { searchUrlParts } from "@/lib/search-site-detect";
import type { SearchSiteView, SearchTarget } from "@/lib/search-sites";
import { cn } from "@/lib/utils";

/**
 * Search sites: a settings panel, written once and seldom opened again.
 *
 * Each row shows the address it opens with the searched words set apart, on a
 * title that is really waiting to be added, so "Try" is a search somebody
 * needed anyway. Order is the only ranking: the first site that is on is the
 * button of every request and every report, and says so.
 */
export function SearchSitePanel({
  sites: served,
  example,
}: {
  sites: SearchSiteView[];
  /** The title the addresses are shown with. */
  example: SearchTarget;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  // The form waits to be asked for, except when there is nothing else here.
  const [adding, setAdding] = useState(served.length === 0);

  // A press on a switch or an arrow shows at once, holds until the page has
  // been read again, and goes back by itself if it was refused.
  const [sites, setSites] = useOptimistic(served);
  const [, startWrite] = useTransition();
  const list = useRef<HTMLUListElement>(null);

  function write(
    next: SearchSiteView[],
    url: string,
    init: { method: string; body: unknown },
  ) {
    startWrite(async () => {
      setSites(next);
      try {
        await request(url, init);
        startWrite(() => router.refresh());
      } catch (error) {
        toast.error(requestError(locale, error));
      }
    });
  }

  function toggle(site: SearchSiteView, enabled: boolean) {
    write(
      sites.map((one) => (one.id === site.id ? { ...one, enabled } : one)),
      `/api/admin/search-sites/${site.id}`,
      { method: "PATCH", body: { enabled } },
    );
  }

  function move(index: number, by: -1 | 1) {
    const next = [...sites];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    const { id } = sites[index];
    write(next, "/api/admin/search-sites/order", {
      method: "PUT",
      body: { ids: next.map((site) => site.id) },
    });
    // The row moved under the finger: the same arrow is pressed again, or the
    // other one once there is nowhere left to go that way.
    requestAnimationFrame(() => {
      const arrows = list.current?.querySelectorAll<HTMLButtonElement>(
        `[data-site="${id}"] [data-move]`,
      );
      const same = arrows?.[by === -1 ? 0 : 1];
      (same?.disabled ? arrows?.[by === -1 ? 1 : 0] : same)?.focus();
    });
  }

  const main = sites.find((site) => site.enabled)?.id;

  return (
    <>
      {adding ? null : (
        <PageAction>
          <Button
            size="lg"
            className={BIG_BUTTON}
            onClick={() => setAdding(true)}
          >
            <PlusIcon />
            {t("admin.searchSites.new")}
          </Button>
        </PageAction>
      )}

      {adding ? (
        <section
          aria-label={t("admin.searchSites.new")}
          className="bg-card ring-foreground/10 rounded-2xl p-4 ring-1 sm:p-6"
        >
          <SiteForm
            example={example}
            onDone={() => setAdding(false)}
            cancellable={sites.length > 0}
          />
        </section>
      ) : null}

      {sites.length > 0 ? (
        <ul
          ref={list}
          className="divide-border/70 border-border/70 divide-y border-y"
        >
          {sites.map((site, index) => {
            const parts = searchUrlParts(site, example);
            const open = editing === site.id;
            return (
              <li
                key={site.id}
                data-site={site.id}
                className="transition-opacity data-leaving:opacity-40"
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 py-4 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] lg:gap-x-5">
                  <div className="flex flex-col max-lg:row-span-1">
                    {([-1, 1] as const).map((by) => (
                      <Button
                        key={by}
                        size="icon-xs"
                        variant="ghost"
                        data-move
                        className="disabled:opacity-25 bg-transparent inset-ring-0 pointer-coarse:h-8 pointer-coarse:w-11"
                        disabled={
                          by === -1 ? index === 0 : index === sites.length - 1
                        }
                        aria-label={t(
                          by === -1
                            ? "admin.searchSites.up"
                            : "admin.searchSites.down",
                          { name: site.name },
                        )}
                        onClick={() => move(index, by)}
                      >
                        {by === -1 ? <ArrowUpIcon /> : <ArrowDownIcon />}
                      </Button>
                    ))}
                  </div>

                  <div className={cn("min-w-0", !site.enabled && "opacity-55")}>
                    <p className="flex items-center gap-2.5 text-base font-medium">
                      <span className="truncate">{site.name}</span>
                      {site.id === main ? (
                        <Badge variant="secondary">
                          {t("admin.searchSites.main")}
                        </Badge>
                      ) : null}
                    </p>
                    <SearchedAddress
                      parts={parts}
                      fallback={site.url}
                      className="mt-0.5"
                    />
                  </div>

                  <Switch
                    checked={site.enabled}
                    aria-label={t("admin.searchSites.offer", {
                      name: site.name,
                    })}
                    onCheckedChange={(checked) => toggle(site, checked)}
                    className="lg:order-last lg:mx-1"
                  />

                  <div className="col-span-2 col-start-2 flex items-center gap-2 lg:col-span-1 lg:col-start-auto">
                    {parts ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className={ROW_BUTTON}
                        title={t("admin.searchSites.tryWith", {
                          title: example.title,
                          name: site.name,
                        })}
                        render={
                          <a
                            href={parts.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <ExternalLinkIcon />
                        {t("admin.searchSites.try")}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      className={ROW_BUTTON}
                      aria-expanded={open}
                      onClick={() => setEditing(open ? null : site.id)}
                    >
                      {t("admin.searchSites.edit")}
                    </Button>
                    <div className="max-lg:ml-auto">
                      <RowActions
                        title={site.name}
                        menu={[
                          {
                            label: t("common.delete"),
                            url: `/api/admin/search-sites/${site.id}`,
                            method: "DELETE",
                            confirm: t("admin.searchSites.deleteConfirm", {
                              name: site.name,
                            }),
                          },
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {open ? (
                  <div className="border-border/70 border-t py-5 sm:py-6">
                    <SiteForm
                      site={site}
                      example={example}
                      onDone={() => setEditing(null)}
                      cancellable
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}
