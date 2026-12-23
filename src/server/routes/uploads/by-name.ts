import { errorResponse } from "@/lib/api";
import { requireMember } from "@/lib/auth/session";
import {
  canReadUpload,
  openNarrowUpload,
  openUpload,
} from "@/lib/domain/uploads";
import { NotFoundError } from "@/lib/errors";
import { checkRate, perMinute } from "@/lib/rate-limit";

/**
 * The visual of a note, served by Umbra itself.
 *
 * Members only, like every page that shows one, and a member only reaches the
 * picture of a published note (`canReadUpload`). The name is the digest of the
 * file, so what an address serves never changes: the browser keeps it for a
 * year without asking again. `private`, because the answer depends on who
 * asks, and a cache in front of Umbra must not hand it to whoever comes next.
 *
 * `?w=` asks for it narrower, in one of a few widths: a browser that shrinks a
 * wide picture into a small place draws its slanted edges in steps.
 *
 * Not wrapped in `route()`: the answer is bytes, not JSON.
 */

const NAME = /^([0-9a-f]{64})\.webp$/;

export async function GET(request: Request, params: { name: string }) {
  try {
    const account = await requireMember();
    // A feed page asks for a handful at once and the browser keeps them; the
    // bucket bounds a loop, not a reader.
    checkRate("uploads-read", account.id, perMinute(300));

    const key = NAME.exec(params.name)?.[1];
    if (!key || !(await canReadUpload(key, account))) throw new NotFoundError();

    const width = new URL(request.url).searchParams.get("w");
    const narrow = width ? await openNarrowUpload(key, Number(width)) : null;
    const file = narrow
      ? { body: new Uint8Array(narrow), size: narrow.byteLength }
      : width
        ? null
        : await openUpload(key);
    if (!file) throw new NotFoundError();

    return new Response(file.body, {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(file.size),
        "Cache-Control": "private, max-age=31536000, immutable",
        ETag: `"${key}${width ? `-${width}` : ""}"`,
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
