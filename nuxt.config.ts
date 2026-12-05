// Website and API of worldwide-tv (https://worldwide-tv.dev), on Cloudflare Workers through NuxtHub. The data comes
// from the other repositories of the organisation, read from Cloudflare R2 (cdn.worldwide-tv.dev) at each render (the
// pages and API answers are cached, see routeRules):
// - database: channel registry and logos (countries.json, countries/<cc>.json, search.json, logos.json, logos/<id>.png);
// - epg: TV guides (index.json, <cc>/<date>.json and .xml.gz, status.json, mapping.json).
// Heavy files are never served by the website: /logos/** and /epg/** redirect to Cloudflare R2.
const registryUrl = process.env.NUXT_PUBLIC_REGISTRY_URL || 'https://cdn.worldwide-tv.dev/database'
const epgUrl = process.env.NUXT_PUBLIC_EPG_URL || 'https://cdn.worldwide-tv.dev/epg'

// Built by Cloudflare Workers Builds (WORKERS_CI, preset cloudflare_module found by Nitro) or by hand for it; a local
// `nuxt dev` keeps Nuxt Content in a local SQLite file and caches nothing.
const cloudflare = !!process.env.WORKERS_CI || (process.env.NITRO_PRESET ?? '').startsWith('cloudflare')
// Cloudflare resources of the website (IDs, not secrets)
const D1_ID = 'ae34c194-53d6-4a11-9ec0-eb6f1b43ea28'    // D1 database worldwide-tv-website: the Nuxt Content pages
const CACHE_KV_ID = '1ab602a5d5474aaeaa4e2fcb5be9feeb'  // KV namespace worldwide-tv-website-cache: pages and API answers

// A page names the CSS and JS files of its build (their names change at every build, and a deployment removes the
// files of the build before): a page is cached for its build only, and for `seconds`, after which KV drops it (so
// the pages of a former build are never served and never pile up). The visitor who comes after that time waits for
// one render (a fraction of a second).
const BUILD = (process.env.WORKERS_CI_COMMIT_SHA || Date.now().toString(36)).slice(0, 12)
function page(seconds: number) {
  return { cache: { maxAge: seconds, swr: false, group: `pages/${BUILD}` } }
}

/** An API answer cached `seconds`, then computed again for the next request. Not `swr`: on Workers the refresh in
 * the background is cut when the answer is sent, and the first answer stayed served for good (seen on 2026-12-05:
 * /api/status 8 hours behind). */
function api(seconds: number) {
  return { cache: { maxAge: seconds, swr: false } }
}

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/content', '@nuxthub/core'],

  // Nuxt Content in D1, pages and API answers cached in KV (wrangler bindings DB and CACHE, made by NuxtHub at build
  // time)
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
    experimental: { sqliteConnector: 'native' }
  },

  icon: {
    clientBundle: { scan: true, sizeLimitKb: 512 }
  },

  runtimeConfig: {
    public: { registryUrl, epgUrl }
  },

  // Pages and API answers are kept in the cache (KV), the query being part of the key (each page, filter or day is
  // cached on its own), for the time given: see page() and api() above.
  routeRules: {
    '/docs': { redirect: '/docs/getting-started' },
    '/docs/**': page(3600),
    // the registry changes a few times a day, the guides every 6 hours
    '/': page(3600),
    '/countries': page(3600),
    '/countries/**': page(3600),
    '/channels/**': page(900),
    '/status': page(600),
    '/logos/**': { redirect: { to: `${registryUrl}/logos/**`, statusCode: 302 } },
    '/epg/**': { redirect: { to: `${epgUrl}/**`, statusCode: 302 } },
    '/api/**': { cors: true },
    '/api/channels': api(600),
    '/api/channels/**': api(600),
    '/api/lookup': api(600),
    '/api/guides': api(900),
    '/api/guides/**': api(300),
    '/api/countries/**': api(600),
    '/api/status': api(300),
    '/api/wall': api(86400)
  },

  // wrangler.json written with the build (.output/server/wrangler.json, found by `wrangler deploy`); `website` is the
  // name of the Worker on Cloudflare
  nitro: {
    cloudflare: { deployConfig: true, nodeCompat: true, wrangler: { name: 'website' } }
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
