// Website and API of worldwide-tv (Cloudflare Workers, through NuxtHub; Vercel until the move is done). The data comes from the other repositories of the organisation, read
// from Cloudflare R2 (cdn.worldwide-tv.dev) at each render (the pages and API answers are cached, see routeRules):
// - database: channel registry and logos (countries.json, countries/<cc>.json, search.json, logos.json, logos/<id>.png);
// - epg: TV guides (index.json, <cc>/<date>.json and .xml.gz, status.json, mapping.json).
// Heavy files are never served by the website: /logos/** and /epg/** redirect to Cloudflare R2.
const registryUrl = process.env.NUXT_PUBLIC_REGISTRY_URL || 'https://cdn.worldwide-tv.dev/database'
const epgUrl = process.env.NUXT_PUBLIC_EPG_URL || 'https://cdn.worldwide-tv.dev/epg'

// Built by Cloudflare Workers Builds (WORKERS_CI, preset cloudflare_module found by Nitro) or by hand for it.
const cloudflare = !!process.env.WORKERS_CI || (process.env.NITRO_PRESET ?? '').startsWith('cloudflare')
// Cloudflare resources of the website (account of the organisation; IDs, not secrets)
const D1_ID = 'ae34c194-53d6-4a11-9ec0-eb6f1b43ea28'       // D1 database worldwide-tv-website: the Nuxt Content pages
const CACHE_KV_ID = '1ab602a5d5474aaeaa4e2fcb5be9feeb' // KV namespace worldwide-tv-website-cache: pages and API answers

/** Route rule of an API answer kept `seconds`, then served stale while it is computed again: on Vercel by its CDN
 * (headers; `isr` would drop the query), on Cloudflare by Nitro in the cache of NuxtHub (the query is in the key). */
function cdn(seconds: number) {
  if (cloudflare) return { swr: seconds }
  return { headers: { 'cache-control': `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds}` } }
}

/** Route rule of a page rendered again in the background when older than `seconds`; `query`: the query parameters
 * that make a page of their own (Vercel ISR ignores the others; on Cloudflare every query is cached on its own). */
function page(seconds: number, query?: string[]) {
  if (cloudflare) return { swr: seconds }
  return { isr: query ? { expiration: seconds, allowQuery: query } : seconds }
}

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/content', '@nuxthub/core'],

  // Cloudflare: Nuxt Content in D1, pages and API answers cached in KV (wrangler bindings DB and CACHE, made by
  // NuxtHub at build time). Vercel: nothing here, as before.
  hub: cloudflare
    ? {
        db: { dialect: 'sqlite', driver: 'd1', connection: { databaseId: D1_ID } },
        cache: { driver: 'cloudflare-kv-binding', namespaceId: CACHE_KV_ID }
      }
    : {},

  devtools: { enabled: false },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ],
      meta: [
        { property: 'og:image', content: '/og-image.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'theme-color', content: '#11141b' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  colorMode: { preference: 'dark' },

  content: {
    build: { markdown: { toc: { searchDepth: 1 } } },
    experimental: { sqliteConnector: 'native' },
    // with NuxtHub, Nuxt Content no longer moves its SQLite file to /tmp on Vercel by itself
    ...(process.env.VERCEL ? { database: { type: 'sqlite' as const, filename: '/tmp/contents.sqlite' } } : {})
  },

  icon: {
    clientBundle: { scan: true, sizeLimitKb: 512 }
  },

  runtimeConfig: {
    public: { registryUrl, epgUrl }
  },

  routeRules: {
    '/docs': { redirect: '/docs/getting-started' },
    '/docs/**': page(86400),
    // pages: rendered again in the background when older than this (the registry changes a few times a day, the
    // guides every 6 hours)
    '/': page(3600),
    '/countries': page(3600),
    // the state of these pages is in their query (page, filters, day): each one is rendered and cached on its own
    '/countries/**': page(3600, ['page', 'q', 'mode', 'cat', 'closed']),
    '/channels/**': page(900, ['date']),
    '/status': page(600),
    '/logos/**': { redirect: { to: `${registryUrl}/logos/**`, statusCode: 302 } },
    '/epg/**': { redirect: { to: `${epgUrl}/**`, statusCode: 302 } },
    // API answers: cached by the CDN with their query (`date`, `q`...). Not `cache`/`isr`: on Vercel these make the
    // route an ISR function, which drops the query
    '/api/**': { cors: true },
    '/api/channels': cdn(600),
    '/api/channels/**': cdn(600),
    '/api/lookup': cdn(600),
    '/api/guides': cdn(900),
    '/api/guides/**': cdn(300),
    '/api/countries/**': cdn(600),
    '/api/status': cdn(300),
    '/api/wall': cdn(86400)
  },

  // Cloudflare: wrangler.json written with the build (.output/server/wrangler.json, found by `wrangler deploy`)
  nitro: {
    cloudflare: { deployConfig: true, nodeCompat: true, wrangler: { name: 'worldwide-tv-website' } }
  },

  experimental: {
    // the data of a page stays in the page: no _payload.json fetched (and rendered by the server) at each change of
    // the query (page, filters, day), which made these changes wait up to a second and a half
    payloadExtraction: false,
    // links are prefetched when hovered or focused, not when visible: a country page shows 48 channel links, each
    // one a page render of the server
    defaults: { nuxtLink: { prefetchOn: { interaction: true, visibility: false } } }
  },

  compatibilityDate: '2026-06-30'
})
