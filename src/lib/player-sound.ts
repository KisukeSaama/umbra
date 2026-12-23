/**
 * How loud a trailer plays, and what its player says about it.
 *
 * YouTube's player starts at full volume every time it is embedded, and listens
 * to the page holding it through messages. Its picture quality is not here on
 * purpose: the player ignores any page that asks for one, and keeps the choice
 * made in its own menu by itself.
 */
export type Sound = { volume: number; muted: boolean };

export const DEFAULT_SOUND: Sound = { volume: 50, muted: false };

/** What was kept in the browser, or the default when it cannot be read. */
export function parseSound(kept: string | null): Sound {
  return soundOf(parse(kept)) ?? DEFAULT_SOUND;
}

/** The sound a message of the player reports, when it reports one. */
export function reportedSound(message: unknown): Sound | null {
  const body = parse(message);
  return isRecord(body) ? soundOf(body.info) : null;
}

/**
 * What to keep once the player reports a sound. A slider pulled down to nothing
 * is a mute: keeping zero would leave the next trailer with no sound to return.
 */
export function soundToKeep(reported: Sound, previous: Sound): Sound {
  return reported.volume === 0
    ? { volume: previous.volume, muted: true }
    : reported;
}

export function sameSound(a: Sound, b: Sound): boolean {
  return a.volume === b.volume && a.muted === b.muted;
}

function soundOf(value: unknown): Sound | null {
  if (!isRecord(value)) return null;
  const { volume, muted } = value;
  if (typeof volume !== "number" || typeof muted !== "boolean") return null;
  if (!(volume >= 0 && volume <= 100)) return null;
  return { volume: Math.round(volume), muted };
}

function parse(text: unknown): unknown {
  if (typeof text !== "string") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
