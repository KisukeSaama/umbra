import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { CloseIcon, MovieIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogOverlay,
  DialogPortal,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslator } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/**
 * A trailer, once somebody asks for it, with the lights down.
 *
 * It opens over the page rather than inside it: the picture gets all the room
 * the screen has, nothing underneath moves, and closing it leaves the reader
 * where they were. The frame does not exist before the press, so nothing plays
 * on its own and the host of the video hears nothing about a member who only
 * passed by. It is bounded like every page a note sets inside itself (ADR
 * 0018), but it does send the origin, without which the player refuses to run.
 */
export function Trailer({
  id,
  title,
  variant = "ghost",
  className,
}: {
  id: string;
  title: string;
  variant?: "default" | "ghost";
  className?: string;
}) {
  const t = useTranslator();
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            size="lg"
            variant={variant}
            className={cn("h-13 rounded-xl px-6 text-base", className)}
          />
        }
      >
        <MovieIcon />
        {t("trailer.watch")}
      </DialogTrigger>
      <DialogPortal>
        {/* Both fade for as long and stay faded: the one that finished first came
            back opaque for the time the other still needed, a black flash. */}
        <DialogOverlay className="data-closed:fill-mode-forwards bg-black/90 ease-soft duration-(--motion-turn) data-closed:duration-(--motion-leave) night:bg-black/90" />
        {/* As wide as the screen allows while the whole picture stays on it. */}
        <DialogPrimitive.Popup className="dark umbra-night data-open:animate-in data-open:fade-in-0 data-open:zoom-in-98 data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards fixed top-1/2 left-1/2 z-50 w-[min(100vw,calc((100dvh-9rem)*16/9))] max-w-[96rem] -translate-x-1/2 -translate-y-1/2 bg-transparent! ease-soft duration-(--motion-turn) data-closed:duration-(--motion-leave) outline-none sm:w-[min(calc(100vw-4rem),calc((100dvh-9rem)*16/9))]">
          <div className="flex items-center justify-between gap-4 px-4 pb-3 sm:px-0">
            <DialogPrimitive.Title className="min-w-0 truncate text-lg font-medium">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              render={<Button variant="ghost" className="h-11 px-4" />}
            >
              <CloseIcon />
              {t("common.close")}
            </DialogPrimitive.Close>
          </div>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={t("trailer.of", { title })}
            className="aspect-video w-full border-0 bg-black sm:rounded-xl"
            referrerPolicy="strict-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        </DialogPrimitive.Popup>
      </DialogPortal>
    </Dialog>
  );
}
