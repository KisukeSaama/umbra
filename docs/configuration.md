# Configuration

Every variable Umbra reads. `.env.example` holds the same list with values to
start from; what the pipeline sets in production is in
[deployment.md](deployment.md).

No third-party API key belongs in this repository. TMDB and Plex credentials live
in the Janus vault; Umbra only carries its own Janus key. See [JANUS.md](../JANUS.md).

| Variable                     | Required | Purpose                                            |
| ---------------------------- | -------- | -------------------------------------------------- |
| `DATABASE_URL`               | yes      | PostgreSQL connection                              |
| `JANUS_URL`                  | yes      | Gateway address                                    |
| `JANUS_APPLICATION_ID`       | yes      | This service, in Janus. Not a secret               |
| `JANUS_API_KEY`              | yes      | This service's key. Secret                         |
| `JANUS_LIBRARY_SLUG`         | no       | Media library slug, default `kisuflix`             |
| `JANUS_METADATA_SLUG`        | no       | Metadata slug, default `tmdb-v3`                   |
| `JANUS_ANIME_SLUG`           | no       | MyAnimeList slug, default `myanimelist-v2`         |
| `JANUS_PLEX_TV_SLUG`         | no       | plex.tv slug for sign-in, default `plex-tv`        |
| `SERVER_NAME`                | no       | What the Plex server is called, default `Kisuflix` |
| `SUN_LATITUDE`               | no       | Where sunset is read, in degrees, default Paris    |
| `SUN_LONGITUDE`              | no       | The same, east of Greenwich                        |
| `ADMIN_PLEX_ACCOUNT_ID`      | no       | Plex account promoted to admin on first sign-in    |
| `SESSION_TTL_DAYS`           | no       | Session lifetime, default 30                       |
| `DEV_LOGIN`                  | no       | Opens the development sign-in. Never in production |
| `STORAGE_PATHS`              | no       | Published volumes, `Label:/path`, comma separated  |
| `PLEX_PRODUCT`               | no       | Product name sent to plex.tv, default `Umbra`      |
| `PLEX_CLIENT_ID`             | no       | Client id sent to plex.tv, default `umbra-hub`     |
| `APP_URL`                    | no       | Public origin, for absolute icon and preview URLs  |
| `CRON_SECRET`                | for sync | Shared by the worker and `POST /api/cron/sync`     |
| `SYNC_INTERVAL_MINUTES`      | no       | Worker interval, default 30                        |
| `SYNC_STARTUP_DELAY_SECONDS` | no       | Worker wait before its first call, default 45      |

`DEV_LOGIN` is spelled `true` or `false` and read as that word rather than for
the truthiness of a string, so `false` is off. Absent or empty falls
back to the default, which is off, and a word neither of them recognises fails the boot
rather than being guessed at: a switch that guards who gets in is not a place to
be lenient.
