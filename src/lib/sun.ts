/**
 * When the sun rises and sets, worked out rather than asked for.
 *
 * The position of the sun is a formula, good to a minute or two, so there is no
 * service to call and nothing to be refused. Pure, and shared by the server,
 * which computes the days ahead, and the browser, which only reads them.
 */

/** The upper edge of the sun on the horizon, refraction included. */
const HORIZON_DEGREES = -0.833;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Shorter than any day or night a switch could be missed in. */
const STEP = 10 * MINUTE;
const J2000 = Date.UTC(2000, 0, 1, 12);

export type Place = { latitude: number; longitude: number };

/** What the browser needs to know: how it starts, and each time it turns. */
export type Daylight = {
  /** Whether the sun was down when this was computed. */
  night: boolean;
  /** Every sunrise and sunset after that, in order, in epoch milliseconds. */
  turns: number[];
};

const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);

/** Height of the sun above the horizon, in degrees. */
export function sunElevation(at: number, place: Place): number {
  const days = (at - J2000) / DAY;
  const anomaly = 357.529 + 0.98560028 * days;
  const longitude =
    280.459 +
    0.98564736 * days +
    1.915 * sin(anomaly) +
    0.02 * sin(2 * anomaly);
  const tilt = 23.439 - 0.00000036 * days;
  const ascension =
    (Math.atan2(cos(tilt) * sin(longitude), cos(longitude)) * 180) / Math.PI;
  const declination = Math.asin(sin(tilt) * sin(longitude));
  const sidereal = 280.46061837 + 360.98564736629 * days;
  const hourAngle = sidereal + place.longitude - ascension;
  return (
    (Math.asin(
      sin(place.latitude) * Math.sin(declination) +
        cos(place.latitude) * Math.cos(declination) * cos(hourAngle),
    ) *
      180) /
    Math.PI
  );
}

/**
 * The daylight from `now` on, for so many days.
 *
 * Found by walking the days and closing in on each crossing, so a place where
 * the sun does not set in June simply has no turn there.
 */
export function daylight(now: number, place: Place, days = 14): Daylight {
  const isNight = (at: number) => sunElevation(at, place) < HORIZON_DEGREES;
  const night = isNight(now);
  const turns: number[] = [];

  let before = night;
  for (let at = now + STEP; at <= now + days * DAY; at += STEP) {
    const after = isNight(at);
    if (after === before) continue;
    let low = at - STEP;
    let high = at;
    while (high - low > 1000) {
      const middle = (low + high) / 2;
      if (isNight(middle) === before) low = middle;
      else high = middle;
    }
    turns.push(Math.round(high));
    before = after;
  }
  return { night, turns };
}

/** Paper and Coat, the two `--background` of globals.css, for a browser bar. */
export function barColor(night: boolean): string {
  return night ? "#111214" : "#fbf9f7";
}

/** Whether it is night at `now`, read from what was computed earlier. */
export function isNightAt({ night, turns }: Daylight, now: number): boolean {
  const passed = turns.filter((turn) => turn <= now).length;
  return passed % 2 === 0 ? night : !night;
}
