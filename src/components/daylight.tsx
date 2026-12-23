"use client";

import { useEffect, useSyncExternalStore } from "react";

import { barColor, type Daylight, isNightAt } from "@/lib/sun";

/**
 * Light by day, dark after sunset, and nothing to set.
 *
 * The server works out the sunrises and sunsets of the days ahead and the page
 * carries them. An inline script puts the right class on the root before the
 * first paint, and `DaylightFollower` turns the page over when the next one
 * comes, for whoever is reading at that moment. See
 * `docs/adr/0024-the-sun-sets-the-appearance.md`.
 */
declare global {
  interface Window {
    /** Left by the inline script, for the screen that replaces the layout. */
    umbraDaylight?: Daylight;
  }
}

/** The longest a browser timer can wait without overflowing. */
const LONGEST_WAIT = 2 ** 31 - 1;

const subscribers = new Set<() => void>();
const isDark = () => document.documentElement.classList.contains("dark");

function set(night: boolean) {
  document.documentElement.classList.toggle("dark", night);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", barColor(night));
  for (const notify of subscribers) notify();
}

/** One slow fade of the whole page, or at once for whoever asked for no motion. */
function turn(night: boolean) {
  const root = document.documentElement;
  if (
    !document.startViewTransition ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return set(night);

  root.dataset.umbraTurning = "";
  const transition = document.startViewTransition(() => set(night));
  // Skipped, when the tab goes away under it: the class is set all the same.
  transition.ready.catch(() => {});
  void transition.finished.finally(() => delete root.dataset.umbraTurning);
}

/** Keeps the page on the sun, and returns the way to stop. */
export function followSun(daylight: Daylight): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  function check() {
    clearTimeout(timer);
    const now = Date.now();
    const night = isNightAt(daylight, now);
    if (night !== isDark()) turn(night);
    const next = daylight.turns.find((at) => at > now);
    if (next) timer = setTimeout(check, Math.min(next - now, LONGEST_WAIT));
  }

  // Already right on the page; the browser bar may not be.
  set(isNightAt(daylight, Date.now()));
  check();
  // A timer sleeps with the machine, so a page coming back looks again.
  document.addEventListener("visibilitychange", check);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

export function DaylightFollower({ daylight }: { daylight: Daylight }) {
  useEffect(() => followSun(daylight), [daylight]);
  return null;
}

/** For the rare component that has to be told, a toast for one. */
export function useNight(): boolean {
  return useSyncExternalStore(
    (notify) => {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
    isDark,
    () => false,
  );
}

/** Applied before the first paint, the way the text size is. */
export function DaylightScript({
  daylight,
  nonce,
}: {
  daylight: Daylight;
  nonce?: string;
}) {
  const script = `(function(d){window.umbraDaylight=d;var n=Date.now(),p=d.turns.filter(function(t){return t<=n}).length;document.documentElement.classList.toggle("dark",p%2?!d.night:d.night)})(${JSON.stringify(daylight)})`;
  // Without the request's nonce the Content Security Policy refuses it.
  return (
    <script
      nonce={nonce}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
