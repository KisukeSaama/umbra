# Working on Umbra

Umbra is the front door of a private Plex server (Kisuflix): search a title, ask
for it, follow what arrives, take part in the decisions. Read `docs/product.md`
before changing behaviour and `docs/architecture.md` before changing structure.

## Non-negotiable rules

1. **Every third-party API call goes through Janus.** Read `JANUS.md` first. No
   API key ever enters this repository, and nothing Janus already does (response
   cache, retries, backoff, circuit breaking, quotas, OAuth tokens) gets
   reimplemented here.
2. **No free text from members.** No comments, chat, reviews or captions. Members
   search, request, report, vote and read, and every one of those is a choice
   from a list. That constraint is the product, not a missing feature: it is what
   removes moderation entirely. See `docs/adr/0008-reports-are-choices.md`.
3. **Umbra runs on the same machine as the media server.** Never build uptime
   indicators, "server online" badges or availability monitoring. If Umbra
   answers, the server is up.
4. **Umbra handles no money.** Not a provider, not an amount, not a target. A
   fundraiser is an announcement carrying a link to the page where it actually
   happens. No donor identity, no progress bar, no wording suggesting that
   contributing buys access. See `docs/adr/0010-no-funding-goal.md`.
5. **Collect the minimum.** A Plex account id and a display name. No e-mail, no
   Plex token, and never a list of what a person watched. The one exception is
   `taste_profile`: a handful of weighted genre ids per account, rebuilt from a
   rolling window on every sync and therefore replaced rather than accumulated.
   It has no switch: see `docs/adr/0007-aggregated-taste-profile.md` and
   `docs/adr/0013-personalisation-is-not-optional.md`. Public statistics are
   aggregates.
6. **Code and documentation in English.** The interface is bilingual and detected
   from `Accept-Language`; every user-visible string lives in
   `src/lib/i18n/dictionaries.ts`.
7. **No em dashes, no emoji**, anywhere: code, comments, documentation, UI copy.

## Shape of the code

```
src/pages           the views, one folder per address; src/pages/admin the workspace
src/client          the router, the reads (TanStack Query) and moving around
src/components      what the views are made of
src/server          the process, on Hono: the document, and the REST surface
src/server/pages    what each view is given, read from the domain
src/server/routes   mutations, search, sign-in, sync
src/lib/domain      the business rules; pages and routes stay thin
src/lib/discovery   pure mapping from a closed set of answers to a query
src/lib/reports     the report rules: which reasons apply, which moves are legal
src/lib/providers   integration contracts and their implementations
src/lib/jobs        scheduled work, idempotent and observable
src/lib/db          Drizzle schema and connection
```

The browser draws, the server answers: see `docs/adr/0025-hono-then-vite.md`.
Everything goes through `src/server`, so there is one place where validation,
rate limiting and authorisation are applied.

- A new write is a handler in `src/server/routes` and a line in
  `src/server/app.ts`.
- A new page is a read in `src/server/pages`, declared with `forMembers` or
  `forStaff` and named in `src/server/pages/index.ts`; a view in `src/pages`,
  which is given the answer as `data`; a route in `src/client/router.tsx`; and
  its address in `KNOWN`, in `src/server/document.ts`.
- A part of a page that depends on a slow provider is a read of its own, taken
  with `useRead` inside a `Part`, so it never holds the page.
- After a write, `useRouter().refresh()` reads again whatever is on screen.
- `src/client`, `src/components` and `src/pages` import types from the server
  side, never values: the build fails on it.

## Conventions

- Uniqueness is enforced by the database (partial unique indexes), never by a
  read-then-write in application code.
- Jobs must be idempotent and must not depend on running at a given time: they
  compare dates against now, so downtime is caught up rather than lost.
- Errors return a stable code and a `messageKey`; the client owns the wording.
- Icons come from `src/components/icons.tsx`, never directly from the library.
- New user-visible text means a new key in both dictionaries; `fr` is typed
  against `en`, so a missing translation fails the build.
- The Plex server is never named in a text: write `{server}`, which every
  translator fills from `SERVER_NAME`.
- Visual decisions follow `docs/DESIGN.md`.

## Remotes: GitLab and GitHub stay in sync

The repository lives in two places and both must always carry the same refs.
`origin` (fetch) is GitLab, `https://gitlab.kisukesaama.com/devops/apps/umbra.git`,
the deployment remote CI/CD and the server pull from. `gh` is GitHub,
`git@github.com:KisukeSaama/umbra.git`, the source mirror used for code hosting,
issues and review.

`origin` carries two push URLs, so a single `git push` sends the same refs to
both. Never push to only one. Verify
with `git remote -v`, where `origin` must list two `(push)` lines. If GitHub
rejects a push GitLab accepted, the two sides have drifted; fix it with
`git push gh <branch>` before doing anything else.

On a fresh clone, restore that configuration once:

```bash
git remote add gh git@github.com:KisukeSaama/umbra.git
git remote set-url --add --push origin https://gitlab.kisukesaama.com/devops/apps/umbra.git
git remote set-url --add --push origin git@github.com:KisukeSaama/umbra.git
```

## Before you finish

```bash
bun run lint
bun run typecheck
bun run test
bun run format:check
```

`bun run format` writes what the last one reports. The database-backed part of
the suite is skipped unless `UMBRA_TEST_DATABASE_URL` points at a database it
may empty; the rules that live in SQL are asserted there and nowhere else, so
run it whenever you touch one:

```bash
UMBRA_TEST_DATABASE_URL=postgres://umbra:umbra@localhost:5432/umbra_test bun run test
```
