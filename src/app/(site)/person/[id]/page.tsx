import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/back-link";
import { BackToTop } from "@/components/back-to-top";
import { EmptyNote } from "@/components/empty-note";
import { PersonIcon } from "@/components/icons";
import { NightPicture, Still } from "@/components/night-picture";
import { Poster } from "@/components/poster";
import { SectionHeading } from "@/components/section";
import { Shelf } from "@/components/shelf";
import { TitleCard } from "@/components/title-card";
import { currentAccount, requireMemberPage } from "@/lib/auth/session";
import { personPage } from "@/lib/domain/people";
import { getI18n } from "@/lib/i18n/server";

/** Same reasoning as a title: the tab names the person, once signed in. */
export async function generateMetadata({
  params,
}: PageProps<"/person/[id]">): Promise<Metadata> {
  const account = await currentAccount();
  if (!account) return {};

  const { id } = await params;
  if (!/^\d+$/.test(id)) return {};

  const { locale } = await getI18n();
  const person = await personPage(id, locale).catch(() => null);
  return person ? { title: person.name } : {};
}

/**
 * One person, and their work by what they did on it.
 *
 * Reached from a title's byline or cast, it is the way to follow a director or
 * an actor from one title to the next. Every card still carries its state, so
 * "what else did they make that is already here" is answered at a glance.
 */
export default async function PersonPage({
  params,
}: PageProps<"/person/[id]">) {
  await requireMemberPage();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const { t, locale } = await getI18n();
  const person = await personPage(id, locale);

  return (
    <>
      <header
        data-umbra-top="night"
        className="dark umbra-night umbra-cut-foot relative overflow-hidden dark:[--background:var(--card)]!"
      >
        <NightPicture>
          <Still backdropUrl={null} posterUrl={person.photoUrl} preload />
        </NightPicture>
        <div className="umbra-container relative space-y-6 pt-5 pb-[calc(var(--umbra-slant)+2rem)] sm:space-y-8 sm:pt-7">
          <BackLink
            fallback="/discover"
            className="ml-0 h-11 rounded-xl px-4 pointer-coarse:h-11"
          />
          <div className="flex items-end gap-5 sm:gap-10">
            <div className="w-32 shrink-0 sm:w-56 lg:w-72">
              <Poster
                src={person.photoUrl}
                alt={person.name}
                captioned
                sizes="(min-width: 1024px) 18rem, 14rem"
                preload
              />
            </div>
            <h1 className="min-w-0 pb-[0.1em] text-[2.75rem] leading-[0.95] text-balance sm:text-[5rem] lg:text-[7rem]">
              {person.name}
            </h1>
          </div>
        </div>
      </header>

      <div className="umbra-container space-y-16 pt-8 pb-14 sm:space-y-24 sm:pt-12 sm:pb-20">
        {person.groups.length > 0 ? (
          person.groups.map((group, index) =>
            // What they are known for is laid out whole; the rest are runs.
            index === 0 ? (
              <section key={group.role} className="umbra-fade">
                <SectionHeading title={t(`person.role.${group.role}`)} />
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-6">
                  {group.titles.map((item, place) => (
                    <TitleCard
                      key={`${item.kind}:${item.providerId}`}
                      kind={item.kind}
                      providerId={item.providerId}
                      title={item.title}
                      year={item.year}
                      posterUrl={item.posterUrl}
                      voteAverage={item.voteAverage}
                      voteCount={item.voteCount}
                      availability={item.availability}
                      preload={place < 4}
                    />
                  ))}
                </div>
              </section>
            ) : (
              <Shelf
                key={group.role}
                title={t(`person.role.${group.role}`)}
                items={group.titles}
                delayMs={index * 80}
              />
            ),
          )
        ) : (
          <EmptyNote icon={PersonIcon}>{t("person.empty")}</EmptyNote>
        )}
      </div>
      <BackToTop />
    </>
  );
}
