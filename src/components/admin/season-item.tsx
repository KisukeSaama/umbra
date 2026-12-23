import type { RowMove } from "@/components/admin/row-actions";
import { runsOf } from "@/lib/desk";
import type { OpenSeason } from "@/lib/domain/series";
import { formatEpisodeRuns } from "@/lib/format";
import type { Translator } from "@/lib/i18n";

/** The episodes of a season as an indexer spells them. */
export function codes(season: OpenSeason): string {
  return formatEpisodeRuns(
    season.seasonNumber,
    runsOf(season.episodes.map(({ number }) => number)),
  );
}

/** What can be said by hand of one episode the tracker is waiting for. */
export function episodeMoves(taskId: string, t: Translator): RowMove[] {
  const url = `/api/admin/episodes/tasks/${taskId}`;
  return [
    { label: t("admin.episodes.done"), url, body: { status: "done" } },
    { label: t("admin.episodes.dismiss"), url, body: { status: "dismissed" } },
  ];
}
