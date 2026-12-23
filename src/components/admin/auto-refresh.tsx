import { useRouter } from "@/client/navigation";
import { useEffect } from "react";

/**
 * Keeps a page current while something is working.
 *
 * A page is read once, which is exactly right for one you open, read and act
 * on. It is wrong for one you leave open while a step runs: the figures freeze
 * at the moment they were read. So while there is something to watch, they are
 * asked for again on a slow beat.
 */
export function AutoRefresh({
  active,
  everyMs = 5000,
}: {
  active: boolean;
  /** Slow on purpose. This reads the whole page again. */
  everyMs?: number;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(timer);
  }, [active, everyMs, router]);

  return null;
}
