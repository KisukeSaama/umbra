import type { Daylight } from "@/lib/sun";

/**
 * What has to be on the page before it is painted, run from the document itself:
 * the size of the text and the side of the day. React picks both up afterwards,
 * in `src/components/text-size.tsx` and `src/components/daylight.tsx`.
 */
export const TEXT_SIZE_KEY = "umbra-text";
export const LARGE_TEXT_CLASS = "umbra-text-large";

export function firstPaintScript(daylight: Daylight): string {
  return `${textSizeScript()};${daylightScript(daylight)}`;
}

function textSizeScript(): string {
  return `try{if(localStorage.getItem(${JSON.stringify(TEXT_SIZE_KEY)})==="large")document.documentElement.classList.add(${JSON.stringify(LARGE_TEXT_CLASS)})}catch(e){}`;
}

function daylightScript(daylight: Daylight): string {
  return `(function(d){var n=Date.now(),p=d.turns.filter(function(t){return t<=n}).length;document.documentElement.classList.toggle("dark",p%2?!d.night:d.night)})(${JSON.stringify(daylight)})`;
}
