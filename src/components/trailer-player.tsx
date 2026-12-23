import { useEffect, useRef } from "react";

import {
  parseSound,
  reportedSound,
  sameSound,
  soundToKeep,
  type Sound,
} from "@/lib/player-sound";

const HOST = "https://www.youtube-nocookie.com";
const STORAGE_KEY = "umbra-trailer-sound";
/** How often the player is greeted until it answers. */
const GREETING_MS = 250;

/**
 * The frame a trailer plays in, at the volume the member left the last one.
 *
 * It speaks to the player through messages rather than loading YouTube's own
 * script, which the page's policy would refuse. The sound stays in the browser:
 * the server has nothing to do with it.
 */
export function TrailerPlayer({ id, title }: { id: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const greeting = useRef<number>(undefined);

  function send(message: object) {
    frame.current?.contentWindow?.postMessage(JSON.stringify(message), HOST);
  }

  function greet() {
    window.clearInterval(greeting.current);
    const hello = () => send({ event: "listening", id, channel: "widget" });
    hello();
    greeting.current = window.setInterval(hello, GREETING_MS);
  }

  useEffect(() => {
    let sound = readSound();
    let asked = false;
    // The player first reports its own full volume: nothing it says is the
    // member's choice until it has taken the sound it was given.
    let settled = false;

    function command(func: string, ...args: unknown[]) {
      send({ event: "command", func, args });
    }

    function onMessage(event: MessageEvent) {
      if (event.origin !== HOST) return;
      if (event.source !== frame.current?.contentWindow) return;
      window.clearInterval(greeting.current);
      if (!asked) {
        asked = true;
        command("setVolume", sound.volume);
        command(sound.muted ? "mute" : "unMute");
      }

      const reported = reportedSound(event.data);
      if (!reported) return;
      if (!settled) {
        settled = sameSound(reported, sound);
        return;
      }
      const next = soundToKeep(reported, sound);
      if (sameSound(next, sound)) return;
      sound = next;
      keepSound(sound);
    }

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(greeting.current);
    };
  }, [id]);

  return (
    <iframe
      ref={frame}
      onLoad={greet}
      src={`${HOST}/embed/${id}?autoplay=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
      title={title}
      className="aspect-video w-full border-0 bg-black sm:rounded-xl"
      referrerPolicy="strict-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
      allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
      allowFullScreen
    />
  );
}

function readSound(): Sound {
  try {
    return parseSound(localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseSound(null);
  }
}

function keepSound(sound: Sound) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sound));
  } catch {
    // A browser that refuses storage starts every trailer at the default.
  }
}
