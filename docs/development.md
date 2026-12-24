# Development

## Getting started

Bun 1.5, Docker, and a Janus application id and key.

```bash
cp .env.example .env.local
docker compose up            # app and database, http://localhost:3000
```

`bun run dev` runs Vite with the server inside it: both halves are reloaded as they
are edited, on one port. `bun run build && bun run start` runs what is deployed: one
bundled file served by `Bun.serve`. `bunfig.toml` has every script run on Bun, Vite,
Vitest and ESLint included, even where Node is installed.

`docker compose up postgres` alone, plus `bun install && bun run db:migrate &&
bun run dev`, is the faster loop when you are editing constantly. Migrations are
applied at server start either way.

Sign in through the development entry on `/sign-in` (`DEV_LOGIN=true`): it
creates an administrator with no external call. That flag is read as the word
it is spelled with rather than for the truthiness of a string, so `false`
closes the route and an empty value leaves the default, which is off; a word the application does not
recognise fails the boot rather than being guessed at. To see the administration
side as an assistant, post to the same route by hand with
`{ "username": "helper", "role": "assistant" }`. Then fill the site:

```bash
curl -X POST localhost:3000/api/cron/sync -H "Authorization: Bearer $CRON_SECRET"
```

Without a Janus subscription to `kisuflix` and `tmdb-v3` the sync returns an
upstream error, which is the gateway telling you the subscription is missing.

## Working on the code

- Business rules go in `src/lib/domain`. Views and routes stay thin: a view
  draws what it is given, a route validates and delegates.
- Uniqueness belongs to the database. Add a partial unique index rather than
  a read-then-write; two concurrent requests must not both succeed.
- Jobs must be replayable. Upsert on a natural key, `ON CONFLICT DO NOTHING`
  where a duplicate would be noise, and compare dates against now rather than
  reacting to a moment in time.
- New wording means a key in both dictionaries. `fr` is typed against `en`,
  so a missing translation fails the build rather than showing a blank.
- Icons come from `src/components/icons.tsx`. Adding a glyph means adding an
  export there, never an import from the library in a screen.

## Changing the schema

```bash
# edit src/lib/db/schema.ts
bun run db:generate      # writes drizzle/NNNN_name.sql
bun run db:migrate       # applies it locally
```

Migrations are committed. They are applied at container start by
`src/lib/db/boot.ts`, so a deployment never needs a separate step.

## Tests

```bash
bun run test
```

Vitest, Node environment, `tests/**/*.test.ts`. What is worth testing here is
the logic that decides something: provider parsing (including the XML to JSON
shapes the gateway can produce), the pure rules for availability, seasons,
re-cuts, report reasons and moods, the markdown subset, the file frontier of the
storage page against a real temporary tree, rate limiting, the cross-site guard,
constant-time comparison, pagination, language detection, formatting, the
dictionary parity check, and the parsing of the environment, because a flag read
the wrong way round is a gate left open.

Some rules cannot be told from a pure function, because they are written in
SQL: a request that must only move forwards, an episode whose presence has to be
able to go back to false, a step no second cycle may start. Those live in
`tests/db/`, and they need a database:

```bash
UMBRA_TEST_DATABASE_URL=postgres://umbra:umbra@localhost:5432/umbra_test bun run test
```

The suite applies the migrations itself and empties every table between tests,
so point it at a database it may destroy, never at the one you develop against.
Without that variable those tests are skipped rather than failed: a checkout
with no Postgres to hand is not a broken checkout, and the rest of the suite
still runs anywhere.

## Quality gates

```bash
bun run lint
bun run typecheck
bun run test
```

The same three run in CI on `develop`, on tags and on merge requests.

## Pinned versions

Two dependencies are deliberately not on their newest release:

- TypeScript 6, because typescript-eslint refuses to load against the
  TypeScript 7 API.
- ESLint 9, because `eslint-plugin-jsx-a11y` does not accept ESLint 10 yet.

Both move up as soon as the plugins do. Everything else tracks the latest.

## Style

- Code, comments and documentation in English.
- No em dashes and no emoji, anywhere.
- Comments explain why, not what. A comment that restates the line is noise; one
  that explains a constraint, a race, or a choice is worth keeping.
- Prettier decides formatting: `bun run format`.
