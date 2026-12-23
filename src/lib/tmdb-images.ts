/**
 * Where the pictures of the metadata provider are. Apart from the provider
 * itself, because the interface builds these addresses too.
 */
const IMAGE_BASE = "https://image.tmdb.org/t/p";

export function posterUrl(
  path: string | null | undefined,
  size: "w342" | "w500" = "w342",
) {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

/**
 * The picture that fills a room, as large as the provider holds it.
 *
 * The next size down is 1280 pixels wide, which a desktop screen stretches to
 * twice that. The browser never downloads the original: `next/image` cuts it to
 * the width of the screen, so this must only be drawn through it.
 */
export function backdropUrl(path: string | null | undefined) {
  return path ? `${IMAGE_BASE}/original${path}` : null;
}

/** A face in a row is small; the person's own page shows it large. */
export function profileUrl(
  path: string | null | undefined,
  size: "w185" | "h632" = "w185",
) {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}
