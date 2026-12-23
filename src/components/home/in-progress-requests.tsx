import Link from "next/link";

import { Poster } from "@/components/poster";
import { Rail } from "@/components/rail";
import type { InProgressRequest } from "@/lib/domain/requests";
import { getI18n } from "@/lib/i18n/server";

/**
 * Requests the staff took up and the server does not hold yet.
 *
 * A strip rather than one more shelf: its name stands beside it and the posters
 * are small, because there is nothing to press for yet. Every one of them is at
 * the same step, being fetched, so the name says it once.
 *
 * Shown only when there is something to show. It names titles, never who asked.
 */
export async function InProgressRequests({
  requests,
}: {
  requests: InProgressRequest[];
}) {
  if (requests.length === 0) return null;
  const { t } = await getI18n();

  return (
    <section className="grid grid-cols-1 gap-x-10 gap-y-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-center">
      <h2 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-[1.75rem]">
        {t("section.inProgress")}
      </h2>
      <Rail name="in-progress" arrows="center">
        {requests.map((request) => (
          <Link
            key={request.id}
            href={`/title/${request.media.kind}/${request.media.providerId}`}
            className="group focus-visible:ring-ring/50 w-24 shrink-0 snap-start rounded-lg outline-none focus-visible:ring-3 sm:w-28"
          >
            <Poster
              src={request.media.posterUrl}
              alt={request.media.title}
              captioned
              sizes="(min-width: 640px) 7rem, 6rem"
            />
            <p
              className="mt-2 truncate text-xs font-medium group-hover:underline"
              title={request.media.title}
            >
              {request.media.title}
            </p>
          </Link>
        ))}
      </Rail>
    </section>
  );
}
