<div align="center">

<img src="src/assets/logo.png" alt="Umbra" width="160">

# Umbra

**Your Plex server has a front door. Members ask, you decide, everyone follows.**

A self-hosted companion for a private Plex server: members search a title, ask for what is missing and
follow it until it arrives. The administrator gets one clear queue instead of a stream of messages. Named after
the messenger dog that carries word between the two. English and French.

[Quick start](#quick-start) · [How it works](#how-it-works) · [Features](#features) ·
[FAQ](#faq) · [Docs](#documentation) · [Contributing](#contributing)

![React](https://img.shields.io/badge/interface-React%20%C2%B7%20Vite-blue)
![Hono](https://img.shields.io/badge/server-Hono%20%C2%B7%20Node-orange)
![PostgreSQL](https://img.shields.io/badge/storage-PostgreSQL-336791)
![TMDB](https://img.shields.io/badge/metadata-TMDB-01b4e4)
![Self-hosted](https://img.shields.io/badge/deploy-self--hosted-success)

</div>

---

## Why Umbra?

Sharing a Plex server starts simply, then the messages come: "can you add this?", "episode 4 is missing", "is it
there yet?". The person who runs the server keeps the list in their head, and the people who asked never know
where things stand.

Umbra gives each side its own page. Members find, ask, report and follow, always by choosing from a list and
never by writing. The administrator decides one title at a time, and the server itself says when it has arrived.

| Without Umbra                                       | With Umbra                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| Requests arrive by message, in five different chats | One queue, oldest first, with who is waiting and since when           |
| Three people ask for the same film                  | One request per title; the others join it                             |
| "Is it there yet?"                                  | Everyone waiting is told at each step, and when it is on the server   |
| Nobody notices the episode that never arrived       | Every aired episode still missing is raised, and closed when it lands |
| "There's a problem with that show"                  | A report names the title, the season or episode, and what is wrong    |
| A comment section to moderate                       | No free text from members, so there is nothing to moderate            |

## How it works

```text
   members                Umbra                                    outside
 ┌───────────┐   ┌──────────────────────────┐   ┌───────┐   ┌──────────────┐
 │ search    │──▶│ 1. is it on the server?  │──▶│ Janus │──▶│ Plex server  │
 │ ask       │   │ 2. the queue: you decide │   │ holds │   │ TMDB         │
 │ report    │◀──│ 3. the sync finds it     │◀──│  the  │◀──│ MyAnimeList  │
 │ follow    │   │ 4. everyone is told      │   │ keys  │   │ plex.tv      │
 └───────────┘   └────────────┬─────────────┘   └───────┘   └──────────────┘
                              │
                       ┌──────▼──────┐
                       │ PostgreSQL  │  a local index of the library,
                       └─────────────┘  so a search never waits for Plex
```

1. **Sign in with Plex.** Only people the server is shared with get in.
2. **Search.** Each result says whether it is available, incomplete, already requested, or ready to be asked for.
3. **Decide.** The administrator, or an assistant they named, accepts, puts on hold or refuses, with an optional
   word for whoever is waiting.
4. **It arrives.** A sync compares the library with what was asked. Nobody marks a title as added: Umbra sees it,
   closes the request and tells everyone who was waiting.

<table>
<tr>
<td><img src="docs/images/home.png" alt="The home page: the search, an open question and one's own requests"></td>
<td><img src="docs/images/desk.png" alt="The administrator's desk: one title to decide, with who is waiting for it"></td>
</tr>
<tr>
<td align="center">What a member opens on</td>
<td align="center">What the administrator decides, one title at a time</td>
</tr>
</table>

## Features

**For members**

- Search from anywhere, and shelves for what is new, trending and coming, with the state of each title on its card.
- Ask for a whole title, or only for the season or the episodes the server is short of.
- Report a problem in three choices: which title, where, and what is wrong.
- One page to follow requests and reports, and a bell for what moved.
- A guided picker for the evenings with no idea, and suggestions drawn from what goes with what you watched.
- News from the staff, polls with one vote each, and a look back at every month.

**For the administrator**

- A desk that opens on what to decide, what to add and what to fix, with a keyboard key for each answer.
- A series tracker that compares the broadcast calendar with what is on the server.
- Assistants who work on the same queues, while access stays with the administrator.
- Storage measured by title, with a file explorer to make room, and links that open a folder in
  [Episort](https://github.com/KisukeSaama/Episort).
- Every scheduled job shown with its last run, and safe to run again.

**Private by design**

- Umbra keeps a Plex account id and a display name. No e-mail, no Plex token, no list of what anyone watched.
- No API key in the application: [Janus](https://github.com/KisukeSaama/janus) holds the TMDB and Plex credentials.
- No payments: a fundraiser is a note with a link, and never buys access.
- One request per title and one vote per person, enforced by the database.

**Small and fast**

- One image and one PostgreSQL database; the background worker runs the same image.
- The browser draws the pages, so a visit costs the server a few queries and no rendering.
- The data of the home page is ready in **2 to 3 ms**, and 600 members connected at once cost about **11 MB**
  ([measurements](docs/audit-2026-12-23.md)).

## Quick start

You need Docker with Compose, and a [Janus](https://github.com/KisukeSaama/janus) gateway with an application id
and key for Umbra.

```bash
git clone https://github.com/KisukeSaama/umbra.git
cd umbra
cp .env.example .env.local   # then set JANUS_URL, JANUS_APPLICATION_ID, JANUS_API_KEY and CRON_SECRET
docker compose up
```

Open **http://localhost:3000** and use the development sign-in, which creates an administrator without calling Plex.
Then fill the site with a first sync:

```bash
curl -X POST http://localhost:3000/api/cron/sync -H "Authorization: Bearer <CRON_SECRET>"
```

In Janus, Umbra needs access to your Plex server and to TMDB. MyAnimeList improves the suggestions for anime, and
plex.tv is needed for the real sign-in. [JANUS.md](JANUS.md) explains how the calls are made, and
[configuration.md](docs/configuration.md) lists every setting.

## Deploying to production

`deploy/compose.yml` runs the site, its worker and PostgreSQL behind Traefik. The GitLab pipeline tests, builds and
deploys: by hand from `develop`, and by itself on a `v*` tag. Migrations are applied when the site starts.

Leave `DEV_LOGIN` off, and set `ADMIN_PLEX_ACCOUNT_ID` to the Plex account that should become the administrator.
The [deployment guide](docs/deployment.md) covers the variables, the folders and the checks to make afterwards.

## FAQ

<details>
<summary><b>Does Umbra download anything?</b></summary>

No. It records what is wanted and who is waiting. Accepting a request means someone will add the title; how it
reaches the server is up to them, and Umbra notices once Plex has it.
</details>

<details>
<summary><b>Who can sign in?</b></summary>

Only the people your Plex server is shared with. Umbra checks it with plex.tv at each sign-in, and there is no
second list to maintain. Take the share back and the person can no longer sign in; with the owner's plex.tv access
set up in Janus, their open sessions are closed too.
</details>

<details>
<summary><b>What does it know about what I watch?</b></summary>

It never stores a list. Your recent history is read when suggestions are drawn, then dropped. The one thing kept is
a handful of weighted genres per account, replaced at every sync.
</details>

<details>
<summary><b>Why can't members write anything?</b></summary>

Because everything a member needs to say here fits in a choice: this title, this episode, this problem. With no
comments there is nothing to moderate. The staff can add a word to a request, a report or a note.
</details>

<details>
<summary><b>Can I use it without Janus?</b></summary>

Not today. Every call to Plex, TMDB, MyAnimeList and plex.tv goes through the gateway, which also handles caching,
retries and quotas. That is why no API key lives in Umbra.
</details>

<details>
<summary><b>Does it work with Jellyfin or Emby?</b></summary>

Not yet. The library sits behind a contract, so another server means one new implementation, but sign-in relies on
Plex too.
</details>

<details>
<summary><b>Can Umbra delete my files?</b></summary>

Only from the storage page of the administration, and only inside the folders you published in `STORAGE_PATHS`. Mount
them read-only and deletion is refused.
</details>

<details>
<summary><b>Why does it look different in the evening?</b></summary>

The site is light by day and dark after sunset, where you tell it the server is. It is not a setting: see
[the decision](docs/adr/0024-the-sun-sets-the-appearance.md).
</details>

## Documentation

| Document                                       | What's in it                                                    |
| ---------------------------------------------- | --------------------------------------------------------------- |
| [docs/product.md](docs/product.md)             | What Umbra is, the life of a request, and what it refuses to be |
| [docs/architecture.md](docs/architecture.md)   | Structure, data model, integrations and jobs                    |
| [docs/configuration.md](docs/configuration.md) | Every environment variable                                      |
| [docs/development.md](docs/development.md)     | Working on the code, tests, schema changes                      |
| [docs/deployment.md](docs/deployment.md)       | Development and production environments                         |
| [docs/api.md](docs/api.md)                     | REST surface                                                    |
| [docs/DESIGN.md](docs/DESIGN.md)               | Design system and its named rules                               |
| [docs/adr/](docs/adr/)                         | The decisions worth remembering, and why                        |
| [JANUS.md](JANUS.md)                           | How Umbra reaches other services through the gateway            |

## Contributing

Use Node.js 24. For a faster loop than the full stack, run only the database in Docker:

```bash
docker compose up -d postgres
npm install
npm run db:migrate
npm run dev            # interface and server on one port, reloaded as you edit
```

Before you open a merge request:

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
```

The rules written in SQL are tested against a real database: see [development.md](docs/development.md#tests). Read
[AGENTS.md](AGENTS.md) first, it holds the rules that are not negotiable.

**Found a security issue?** Please report it privately to the maintainer rather than in a public issue.

## Attribution

Titles, posters and calendars come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is
not endorsed or certified by TMDB. The night sky is rendered from NASA's
[Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851) (NASA/Goddard Space Flight Center Scientific Visualization
Studio).

## License

No license has been chosen yet. Until one is, all rights are reserved by the author.
