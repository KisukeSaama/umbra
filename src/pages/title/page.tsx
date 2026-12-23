import type { PageProps } from "@/client/page";
import { useRead } from "@/client/query";
import Image from "@/components/image";
import Link from "@/components/link";

import { CastRail } from "@/components/cast-rail";
import { PageTitle } from "@/components/page-title";
import { Part } from "@/components/part";
import { Rail } from "@/components/rail";
import { Shelf } from "@/components/shelf";
import { ShelfSkeleton } from "@/components/skeletons";
import { TitleCard } from "@/components/title-card";
import { TitleDock } from "@/components/title-dock";
import { TitleSeasons, TitleView } from "@/components/title-view";
import type { TitleDetail } from "@/lib/domain/catalog";
import type { PersonCard } from "@/lib/domain/people";
import { useI18n } from "@/lib/i18n/client";

/**
 * A title on its own page.
 *
 * A title is a page and not a modal: it can be shared, opened in a tab and
 * come back through history like anything else on the web. What a modal would
 * have given it is drawn instead, which is what `docs/DESIGN.md` asks for and
 * what the loading state already promised: the way back at the top left, and
 * once ten seasons have made the scroll long, a dock at the bottom carrying
 * the way back, the way to Plex and the way up.
 *
 * The saga, the other work of whoever signs it and the similar titles are
 * further questions, so they come in under the title rather than holding it
 * back.
 */
export default function TitlePage({ data }: PageProps<"title">) {
  const { detail, crew, plex, trailer, seasons } = data;
  const { collection } = detail;
  const signer = crew.leads[0];
  const subject = {
    kind: detail.kind,
    id: detail.providerId,
    collection: collection?.collectionId,
  };

  return (
    <>
      <PageTitle>{detail.title}</PageTitle>
      <TitleView
        detail={detail}
        leads={crew.leads}
        followed={data.followed}
        live={data.live}
        crowded={data.crowded}
        removedAt={data.removedAt}
        plex={plex}
        trailer={trailer}
        back={
          <TitleDock title={detail.title} plex={plex} fallback="/discover" />
        }
      />
      <div className="umbra-container space-y-12 pt-8 pb-12 sm:space-y-16 sm:pt-10 sm:pb-16">
        {seasons ? <TitleSeasons detail={detail} {...seasons} /> : null}
        <CastRail cast={crew.cast} />
        {collection ? (
          <Part fallback={<ShelfSkeleton />}>
            <Saga collection={collection} />
          </Part>
        ) : null}
        <Part fallback={<ShelfSkeleton />}>
          <Similar subject={subject} />
        </Part>
        {signer ? (
          <Part fallback={<ShelfSkeleton />}>
            <MoreFrom person={signer} subject={subject} />
          </Part>
        ) : null}
      </div>
    </>
  );
}

/** What the shelves under a title are asked with. */
type Subject = {
  kind: TitleDetail["kind"];
  id: string;
  /** The saga it belongs to, whose parts the other shelves leave out. */
  collection: string | undefined;
};

/**
 * The whole saga, so a missing part is seen beside the ones that are here
 * rather than found out one search at a time. Named as the provider names it.
 */
function Saga({
  collection,
}: {
  collection: NonNullable<TitleDetail["collection"]>;
}) {
  const items = useRead("title/saga", { collection: collection.collectionId });
  return <Shelf title={collection.name} items={items} />;
}

/**
 * The other work of whoever signs it, with their face at the head of the run:
 * it is about a person, and everything else on the page is about the title.
 */
function MoreFrom({
  person,
  subject,
}: {
  person: PersonCard;
  subject: Subject;
}) {
  const { t } = useI18n();
  const items = useRead("title/more", { ...subject, person: person.personId });
  if (items.length === 0) return null;
  const heading = t("title.moreFrom", { name: person.name });

  return (
    <section className="umbra-fade grid gap-x-12 gap-y-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Link
        href={`/person/${person.personId}`}
        className="group focus-visible:ring-ring flex items-center gap-4 self-start rounded-2xl outline-none focus-visible:ring-3 lg:flex-col lg:items-start lg:gap-5"
      >
        {person.photoUrl ? (
          <span className="bg-secondary relative size-20 shrink-0 overflow-hidden rounded-full lg:size-40">
            <Image
              src={person.photoUrl}
              alt=""
              fill
              sizes="10rem"
              className="object-cover object-[50%_20%]"
            />
          </span>
        ) : null}
        <h2 className="umbra-heading-2 text-balance underline-offset-4 group-hover:underline">
          {heading}
        </h2>
      </Link>
      <div className="min-w-0">
        <Rail name={heading}>
          {items.map((item) => (
            <div
              key={`${item.kind}:${item.providerId}`}
              className="w-40 shrink-0 snap-start sm:w-48"
            >
              <TitleCard
                kind={item.kind}
                providerId={item.providerId}
                title={item.title}
                year={item.year}
                posterUrl={item.posterUrl}
                voteAverage={item.voteAverage}
                voteCount={item.voteCount}
                availability={item.availability}
              />
            </div>
          ))}
        </Rail>
      </div>
    </section>
  );
}

function Similar({ subject }: { subject: Subject }) {
  const { t } = useI18n();
  const items = useRead("title/similar", subject);
  return <Shelf title={t("title.similar")} items={items} />;
}
