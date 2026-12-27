import "server-only";

import { eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { UpstreamError, isServiceWideFailure } from "@/lib/errors";
import { tmdbProvider } from "@/lib/providers/tmdb";

/**
 * Titles the provider no longer has.
 *
 * An entry can be withdrawn: a second season first filed as a series of its
 * own, then folded back into the show. What Umbra holds under the old id then
 * leads to a page that no longer opens, and a tracked one fails its sync for
 * good. Nothing else ever removes it, so this does.
 *
 * Deleting takes the requests, reports and calendar of the title along, so it
 * rests on more than one answer: see `removeDeadTitles`.
 */

/** Titles asked for per pass. Every one is a call to the provider. */
const PER_PASS = 40;

/**
 * A title the provider answers for, whatever happens to ours. When this one is
 * not found either, it is the address that is wrong and not the title.
 */
const WITNESS = { kind: "movie", providerId: "550" } as const;

const isGone = (error: unknown) =>
  error instanceof UpstreamError &&
  error.origin === "upstream" &&
  error.upstreamStatus === 404;

/**
 * Asks the provider about the titles due for it, then deletes the dead ones.
 *
 * A known title is asked about once a week, a missing one once a day. It is
 * deleted when the provider still does not know it a day after first saying so,
 * and only if nothing is waiting on it: a title the server holds stays, and so
 * does one with an open request or report, which the staff settle first.
 *
 * A failure of the whole service ends the pass: silence is not an absence.
 */
export async function removeDeadTitles(): Promise<number> {
  const due = await db()
    .select({
      id: media.id,
      kind: media.mediaType,
      providerId: media.providerId,
    })
    .from(media)
    .where(
      sql`${media.checkedAt} IS NULL
          OR ${media.checkedAt} < now() - CASE
               WHEN ${media.missingSince} IS NULL THEN interval '7 days'
               ELSE interval '1 day' END`,
    )
    .orderBy(sql`${media.checkedAt} ASC NULLS FIRST`)
    .limit(PER_PASS);

  let trusted = false;
  for (const title of due) {
    let missing = false;
    try {
      await tmdbProvider.details(title.kind, title.providerId);
    } catch (error) {
      if (isServiceWideFailure(error)) throw error;
      missing = isGone(error);
      // Any other trouble says nothing about whether the title exists.
      if (!missing) {
        console.warn(
          `[jobs] dead-titles skipped providerId=${title.providerId}`,
          error,
        );
        await db()
          .update(media)
          .set({ checkedAt: sql`now()` })
          .where(eq(media.id, title.id));
        continue;
      }
    }
    if (missing && !trusted) {
      await tmdbProvider.details(WITNESS.kind, WITNESS.providerId);
      trusted = true;
    }
    await db()
      .update(media)
      .set({
        checkedAt: sql`now()`,
        missingSince: missing
          ? sql`COALESCE(${media.missingSince}, now())`
          : null,
      })
      .where(eq(media.id, title.id));
  }

  const deleted = await db().execute<{ title: string; provider_id: string }>(
    sql`
    DELETE FROM media AS m
     WHERE m.checked_at >= m.missing_since + interval '1 day'
       AND NOT EXISTS (
             SELECT 1 FROM media_request AS r
              WHERE r.media_id = m.id
                AND r.status IN ('requested', 'accepted', 'postponed'))
       AND NOT EXISTS (
             SELECT 1 FROM report AS p
              WHERE p.media_id = m.id
                AND p.status IN ('open', 'acknowledged', 'in_progress'))
       AND NOT EXISTS (
             SELECT 1 FROM library_item AS l
              WHERE (l.tmdb_id = m.provider_id OR l.cut_provider_id = m.provider_id)
                AND l.kind = CASE m.media_type WHEN 'movie' THEN 'movie' ELSE 'show' END)
    RETURNING m.title, m.provider_id`,
  );
  for (const row of deleted)
    console.info(
      `[jobs] dead title deleted providerId=${row.provider_id} title=${row.title}`,
    );
  return deleted.length;
}
