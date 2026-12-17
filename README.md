# worldwide-tv-website

Website and API of the organisation, https://worldwide-tv.dev (Cloudflare Workers, through NuxtHub): channels and
their logos, and the TV guide of each channel. It holds no data: it reads what the data repositories publish on
Cloudflare R2 (https://cdn.worldwide-tv.dev/).

| Repository | Publishes |
|---|---|
| [database](https://github.com/worldwide-tv-logos/database) | channel registry and logos: `countries.json`, `countries/<cc>.json`, `search.json`, `channels.json`, `logos.json`, `logos/<id>.png` |
| [epg](https://github.com/worldwide-tv-logos/epg) | TV guides: `index.json`, `<cc>/<YYYY-MM-DD>.json` and `.xml.gz`, `status.json`, `mapping.json` |

## Pages

| Page | What |
|---|---|
| `/` | home: search, logo wall, figures |
| `/countries`, `/countries/<cc>` | the countries; the channels of one, filtered by category (`?cat=sports,news`, names in the country's language: the first of its `languages` that `categories.json` names, else English; a channel without a category is under none, still in All), side panel `?channel=<id>`, and its files to download |
| `/channels/<id>` | a channel or an edition: logos, IDs, category, time zone, editions, TV guide day by day (now and next) in the visitor's time zone or the channel's (`?time=channel`) |
| `/status` | freshness of the registry and of the last pass of the guides, source by source |
| `/docs/**` | documentation (`content/`, Nuxt Content) |
| `/sitemap.xml`, `/robots.txt` | for search engines |

## API

| Route | What |
|---|---|
| `/api/channels?q=&country=&limit=` | channels by name, our ID, an iptv-org ID or a guide ID |
| `/api/channels/<id>` | a channel (or the channel of an edition) with the days of its guide, its `category` (`{id, label}`, named in the country's language) and `timezone` (the edition's, else the channel's) |
| `/api/countries/<cc>` | the channels of a country, light (what its page shows), and the `categories` they have, named in its language |
| `/api/channels/<id>/programmes?date=YYYY-MM-DD` | its programmes for one UTC day (today by default) |
| `/api/lookup?guide=<guide id>&source=` | our channel for a TV guide's channel ID (epg `mapping.json`) |
| `/api/guides` | the countries with a guide, their days and the file address templates |
| `/api/status` | what `/status` shows |
| `/api/health` | `{"ok": true}` when both data repositories answer |
| `/logos/**`, `/epg/**` | redirected to Cloudflare R2 (cdn.worldwide-tv.dev) |

## Freshness

Nothing is rebuilt when the data changes: pages are rendered by the server and cached in each Cloudflare location (Cache API, for their
build, then rendered again: home and countries 1 hour, channels 15 minutes, status 10 minutes), API answers are
cached 5 to 15 minutes, and each server instance keeps the published files in memory 10 to 60 minutes. A change in database or epg
is visible within about an hour; heavy files (logos, guides) are never served by the website.

## Development

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # unit tests (node --test tests/)
npm run typecheck
npm run build
node scripts/contract.mjs    # the published files still have the fields the website reads
```

Settings (environment variables): `NUXT_PUBLIC_REGISTRY_URL` and `NUXT_PUBLIC_EPG_URL`; the defaults point at the
Cloudflare R2 addresses of database and epg.

## Automation

| Workflow | When | What |
|---|---|---|
| `check` | every push and pull request | typecheck and build |
| `contract` | every day | `scripts/contract.mjs`: the published files and, with the repository variable `SITE_URL`, the live website |
| `health` | every day | lists what went wrong (`.github/scripts/health.py`), Claude fixes it |
| `claude` | `@claude` from a maintainer | answers, fixes on a branch |
| `clock` | always | starts the daily workflows on time (`.github/clock.json`; GitHub drops scheduled runs) |

## Deployment

Cloudflare Workers Builds, linked to this repository (Worker `website`, build `npm run build`, deploy
`npx wrangler deploy`): every push to `main` is deployed to https://worldwide-tv.dev (and www.worldwide-tv.dev).
NuxtHub writes the binding with the build: D1 `DB` (Nuxt Content), its ID in `nuxt.config.ts`. Pages and API answers
are cached in the Cache API of Cloudflare (`server/cache-driver.ts`), not in Workers KV (1,000 writes a day on the
free plan). The repository variable `SITE_URL` holds the website address (`contract`, `health`).
