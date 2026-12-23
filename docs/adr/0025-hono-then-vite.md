# 0025 - Hono for the API, then Vite for the interface

Status: accepted. Replaces the framework choice of
`0001-single-nextjs-application.md`; its reasons for one application stand.

## Context

Umbra shares its machine with the media server, and drawing every page there,
for every visit, spends that machine's time on work a browser can do. Umbra is
private, so nothing is gained from pages a search engine could read.

Rust was considered for the server and set aside: the time goes into waiting
for Postgres and Janus, and it would have meant rewriting the domain layer and
giving up the types shared with the interface.

## Decision

A React application built by Vite, served by one Hono process that also holds
the REST surface. Postgres, Drizzle, Janus and `src/lib/domain` do not change.

**The server hands out one document.** `src/server/document.ts` decides who gets
it, writes the policy with its nonce, and puts in it what must be right before
the first paint (language, daylight, size of the text) and what the frame around
the pages needs. It draws nothing.

**Every page has a read.** `src/server/pages` gathers what a page needs in one
answer, behind the guard it is declared with. The browser makes one call per
page, not one per component; only what waits on a provider is a read of its own.
Answers are written with `devalue`, so dates and maps arrive as they left.

**TanStack Query keeps the answers.** A page one goes back to is there at once
and is read again behind. A write reads again whatever is on screen. None of
this replaces the cache of Janus: it lives in one tab and ends with it.

**React Router moves between pages.** The code of a page is loaded with its
answer, the first time one goes there.

**Pictures come straight from the provider.** Next fetched each poster, resized
it and kept the copies on the disk of the media server. The CDN of TMDB already
serves every width in the format the browser asks for, so `image.tsx` picks one.

## Consequences

- A visit costs a few queries and a few kilobytes of JSON. Nothing is rendered,
  and no picture is resized, on the machine that streams the films.
- A page opens on its frame and fills in, where it used to arrive complete. The
  frames are part of the first download so they show without waiting.
- Dates are written in the timezone of the reader. What a day is, for the
  calendar, stays the business of the server, which sends it.
- The address of a reader reaches the CDN of TMDB, which it did not when Next
  fetched the posters. The page they were on is not sent.
- What the interface may import is checked by the build: a module that says
  `import "server-only"` cannot be reached from it.
- Handlers take a standard `Request` and answer a `Response`, so a test can make
  a whole call with `app.request()`, and every read is tested for its door.
- The server is one file. The runtime image carries it, the build and the one
  native library, sharp, instead of a traced `node_modules`.
