import { SunArea } from "@/components/sun-area";
import { Skeleton } from "@/components/ui/skeleton";

/** The opening of a look back, before its month is known. */
export default function RecapLoading() {
  return (
    <SunArea edge="slant">
      <div
        aria-hidden
        className="umbra-container min-h-[26rem] pt-5 pb-[calc(var(--umbra-slant)+3rem)] sm:pt-7"
      >
        <Skeleton className="h-11 w-28 rounded-xl" />
        <Skeleton className="mt-6 h-14 w-full max-w-md sm:mt-10" />
        <Skeleton className="mt-4 h-7 w-full max-w-sm" />
      </div>
    </SunArea>
  );
}
