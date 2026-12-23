# 0025 - Hono for the API, then Vite for the interface

Status: accepted, in progress. Replaces the framework choice of
`0001-single-nextjs-application.md`; its reasons for one application stand.

## Context

Umbra shares its machine with the media server, and drawing every page there,
for every visit, spends that machine's time on work a browser can do. Umbra is
private, so nothing is gained from pages a search engine could read.

Rust was considered for the server and set aside: the time goes into waiting
for Postgres and Janus, and it would have meant rewriting the domain layer and
giving up the types shared with the interface.

## Decision

The target is a React application built by Vite, served by one Hono process
that also holds the REST surface. Postgres, Drizzle, Janus and `src/lib/domain`
do not change.

It is reached in steps, each of which leaves Umbra deployable:

1. **The REST surface runs on Hono**, mounted inside Next by
   `src/app/api/[...path]/route.ts`. Done.
2. **Every page gets a read route.** What a server component reads from the
   domain, a `GET` answers, behind the same guards.
3. **The interface moves to Vite**, section by section, on those routes.
4. **Next is removed**: Hono serves the build, the policy headers and the
   migrations at start, and the image follows.

## Consequences

- Handlers take a standard `Request` and answer a `Response`, so a test can make
  a whole call with `app.request()`.
- The cross-site check has one place, `src/server/app.ts`, with no exception.
- The session and the language read the request through
  `src/lib/request-context.ts`, which falls back on Next for the pages it still
  draws. That fallback goes with step 4.
- Until step 4 both frameworks are installed.
- A page will show a loading state where it used to arrive complete.
