import type { PageProps } from "@/client/page";
import { AdminArea } from "@/components/admin/area";
import { PageAction } from "@/components/admin/page-action";
import { StorageScan } from "@/components/admin/storage-scan";
import { fullOn } from "@/components/admin/storage/full-on";
import { RoomChart } from "@/components/admin/storage/room-chart";
import { StorageDesk } from "@/components/admin/storage/storage-desk";
import { AdminTitle } from "@/components/page-title";
import type { StorageDetail, StorageTrend } from "@/lib/domain/storage";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { useI18n, useTranslator } from "@/lib/i18n/client";

/**
 * Storage: "I need room, where do I get it back?"
 *
 * Answered from the top down: how much is left and when it runs out, then the
 * titles worth taking off with what each costs somebody, then the disk itself
 * for whoever wants to look inside a folder first.
 *
 * Volume labels come from configuration, so what is on screen is what the
 * operator chose to name, never a raw device path.
 */
export default function AdminStoragePage({ data }: PageProps<"admin/storage">) {
  const { t, locale } = useI18n();
  const { detail, trend, tree, titles, scan, searchSites, canDelete } = data;

  if (!detail)
    return (
      <AdminArea tone="sun">
        <AdminTitle section="admin.nav.storage" />
        <p className="umbra-heading-1 mb-6 max-w-[20ch] text-balance">
          {t("storage.unknown")}
        </p>
        <StorageScan initial={scan} />
      </AdminArea>
    );

  return (
    <>
      <AdminTitle section="admin.nav.storage" />
      <AdminArea tone="sun">
        <PageAction>
          <StorageScan
            initial={scan}
            quiet
            measured={
              tree
                ? {
                    label: t("admin.storage.scannedAt", {
                      date: formatDateTime(tree.scannedAt, locale),
                    }),
                    detail: t("admin.storage.files", { count: tree.fileCount }),
                  }
                : undefined
            }
          />
        </PageAction>
        <RoomLeft detail={detail} trend={trend} locale={locale} />
      </AdminArea>

      <StorageDesk
        volumes={detail.volumes.map((volume) => ({
          label: volume.label,
          usedBytes: volume.usedBytes,
          totalBytes: volume.totalBytes,
        }))}
        roots={tree?.roots ?? []}
        titles={titles}
        availableBytes={detail.availableBytes}
        canDelete={canDelete}
        searchSites={searchSites}
      />
    </>
  );
}

/** What is left, what that comes to, and how it got there. */
function RoomLeft({
  detail,
  trend,
  locale,
}: {
  detail: StorageDetail;
  trend: StorageTrend;
  locale: Locale;
}) {
  const t = useTranslator();
  const { change, daysLeft } = trend;

  const full = fullOn(daysLeft, detail.recordedAt, locale);
  const outlook = !change
    ? null
    : full
      ? t("admin.storage.fullOn", { date: full.said })
      : t(
          daysLeft === null
            ? "admin.storage.steady"
            : "admin.storage.fullLater",
        );

  return (
    <div className="grid items-end gap-x-14 gap-y-8 md:grid-cols-[auto_minmax(0,1fr)]">
      <div>
        <p>
          <span className="umbra-figure umbra-figure-1 block whitespace-nowrap">
            {formatBytes(detail.availableBytes, locale)}
          </span>
          <span className="mt-1 block text-lg font-medium tabular-nums">
            {t("storage.freeOf", {
              total: formatBytes(detail.totalBytes, locale),
            })}
          </span>
        </p>
        {outlook && change ? (
          <p className="mt-6">
            <span className="umbra-heading-2 block text-balance">
              {outlook}
            </span>
            {change.bytes !== 0 ? (
              <span className="mt-1 block text-base tabular-nums">
                {t(
                  change.bytes > 0
                    ? "admin.storage.filled"
                    : "admin.storage.freed",
                  {
                    bytes: formatBytes(Math.abs(change.bytes), locale),
                    count: change.days,
                  },
                )}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>

      <RoomChart
        points={trend.days.map((day) => ({
          at: day.recordedAt.getTime(),
          freeBytes: day.availableBytes,
          label: new Intl.DateTimeFormat(locale, {
            day: "numeric",
            month: "short",
          }).format(day.recordedAt),
        }))}
        full={full}
      />

      {detail.volumes.length > 1 ? (
        <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2 md:col-span-2 xl:grid-cols-3">
          {detail.volumes.map((volume) => (
            <li key={volume.label} className="text-sm">
              <p className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{volume.label}</span>
                <span className="shrink-0 tabular-nums">
                  {formatBytes(volume.availableBytes, locale)}{" "}
                  {t("storage.freeOf", {
                    total: formatBytes(volume.totalBytes, locale),
                  })}
                </span>
              </p>
              <span className="bg-foreground/15 mt-2 block h-2 overflow-hidden rounded-full">
                <span
                  className="bg-foreground block h-full rounded-full"
                  style={{
                    width: `${(volume.usedBytes / (volume.totalBytes || 1)) * 100}%`,
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
