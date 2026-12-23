import Image from "@/components/image";
import Link from "@/components/link";

import { PersonIcon } from "@/components/icons";
import { Rail } from "@/components/rail";
import { SectionHeading } from "@/components/section";
import type { CastCard } from "@/lib/domain/people";
import { useTranslator } from "@/lib/i18n/client";

/**
 * The people in a title, each one a way into everything else they did.
 *
 * Round, because everything else on the page that is rectangular is a title: a
 * face is told from a film before a word is read. Somebody nobody has a photo
 * of keeps a glyph in the same frame. It removes itself when the provider names
 * nobody.
 */
export function CastRail({ cast }: { cast: CastCard[] }) {
  const t = useTranslator();
  if (cast.length === 0) return null;

  return (
    <section className="umbra-fade">
      <SectionHeading title={t("title.cast")} />
      <Rail name={t("title.cast")} arrows="center">
        {cast.map((member) => {
          const role = member.voice
            ? member.character
              ? t("cast.voice", { character: member.character })
              : t("cast.voiceOnly")
            : member.character;
          return (
            <div
              key={member.personId}
              className="w-28 shrink-0 snap-start sm:w-40"
            >
              <Link
                href={`/person/${member.personId}`}
                className="group focus-visible:ring-ring block rounded-2xl text-center outline-none focus-visible:ring-3"
              >
                <div className="bg-secondary relative mx-auto aspect-square w-28 overflow-hidden rounded-full sm:w-36">
                  {member.photoUrl ? (
                    <Image
                      src={member.photoUrl}
                      alt=""
                      fill
                      sizes="9rem"
                      className="object-cover object-[50%_20%] transition-transform duration-500 ease-out-quint group-hover:scale-[1.04]"
                    />
                  ) : (
                    <PersonIcon
                      className="text-muted-foreground absolute inset-0 m-auto size-9"
                      aria-hidden
                    />
                  )}
                </div>
                <p
                  className="mt-3 line-clamp-2 text-base leading-snug font-medium text-balance group-hover:underline"
                  title={member.name}
                >
                  {member.name}
                </p>
                {role ? (
                  <p
                    className="text-muted-foreground truncate text-sm"
                    title={role}
                  >
                    {role}
                  </p>
                ) : null}
              </Link>
            </div>
          );
        })}
      </Rail>
    </section>
  );
}
