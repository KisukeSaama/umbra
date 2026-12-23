import Link from "next/link";

import { Poster } from "@/components/poster";
import { Rail } from "@/components/rail";
import { SectionHeading } from "@/components/section";
import type { InProgressRequest } from "@/lib/domain/requests";
import { getTranslator } from "@/lib/i18n/server";

/**
 * Requests the staff took up and the server does not hold yet.
 *
 * Every one of them is at the same step, so the name of the shelf says it once
 * and the posters carry nothing but their title.
 *
 * Shown only when there is something to show. It names titles, never who asked.
 */
export async function InProgressRequests({
  requests,
}: {
  requests: InProgressRequest[];
}) {
  if (requests.length === 0) return null;
  const t = await getTranslator();

  return (
    <section>
      <SectionHeading title={t("section.inProgress")} />
      <Rail name="in-progress">
        {requests.map((request) => (
          <Link
            key={request.id}
            href={`/title/${request.media.kind}/${request.media.providerId}`}
            className="group focus-visible:ring-ring w-32 shrink-0 snap-start rounded-lg outline-none focus-visible:ring-3 sm:w-40"
          >
            <Poster
              src={request.media.posterUrl}
              alt={request.media.title}
              captioned
              sizes="(min-width: 640px) 10rem, 8rem"
            />
            <p
              className="mt-2.5 line-clamp-2 text-sm leading-snug font-medium wrap-break-word group-hover:underline"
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
