import Link from "next/link";

import { Poster } from "@/components/poster";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { InProgressRequest } from "@/lib/domain/requests";
import { getI18n } from "@/lib/i18n/server";

/**
 * Requests the staff took up and the server does not hold yet.
 *
 * Set in the same rows as the week it stands beside, poster first: a member
 * recognises a title by its poster before they read it, and the two cards then
 * read as one calendar, what airs and what is on its way. Every one of them is at the same step, being fetched, so the
 * heading says it once.
 *
 * Shown only when there is something to show: an empty "coming soon" says
 * nothing a member can act on, so the card leaves the page instead of standing
 * there blank. It names titles, never who asked.
 */
export async function InProgressRequests({
  requests,
  className,
}: {
  requests: InProgressRequest[];
  className?: string;
}) {
  if (requests.length === 0) return null;
  const { t } = await getI18n();

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("section.inProgress")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {requests.map((request) => (
            <li key={request.id}>
              <Link
                href={`/title/${request.media.kind}/${request.media.providerId}`}
                className="group focus-visible:ring-ring/50 flex items-center gap-3 rounded-md outline-none focus-visible:ring-3"
              >
                <div className="w-9 shrink-0">
                  <Poster
                    src={request.media.posterUrl}
                    alt={request.media.title}
                    captioned
                    sizes="2.25rem"
                    className="rounded-md"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium group-hover:underline">
                    {request.media.title}
                  </p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    {request.media.kind === "movie"
                      ? t("common.movie")
                      : t("common.series")}
                    {request.media.year ? ` · ${request.media.year}` : ""}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
