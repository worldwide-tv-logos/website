// Website and API of worldwide-tv (Vercel). The data comes from the other repositories of the organisation, read
// from GitHub Pages at each render (the pages and API answers are cached, see routeRules):
// - database: channel registry and logos (countries.json, countries/<cc>.json, search.json, logos.json, logos/<id>.png);
// - epg: TV guides (index.json, <cc>/<date>.json and .xml.gz, status.json, mapping.json).
// Heavy files are never served by Vercel: /logos/** and /epg/** redirect to GitHub Pages.
const registryUrl = process.env.NUXT_PUBLIC_REGISTRY_URL || 'https://worldwide-tv-logos.github.io/database'
const epgUrl = process.env.NUXT_PUBLIC_EPG_URL || 'https://worldwide-tv-logos.github.io/epg'

/** Route rule of an API answer kept `seconds` by the CDN, then served stale while it is fetched again. */
function cdn(seconds: number) {
  return { headers: { 'cache-control': `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds}` } }
}

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/content'],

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

  routeRules: {
    '/docs': { redirect: '/docs/getting-started' },
    '/docs/**': { isr: 86400 },
    // pages: rendered again in the background when older than this (the registry changes a few times a day, the
    // guides every 6 hours)
    '/': { isr: 3600 },
    '/countries': { isr: 3600 },
    '/countries/**': { isr: 3600 },
    '/channels/**': { isr: 900 },
    '/status': { isr: 600 },
    '/logos/**': { redirect: { to: `${registryUrl}/logos/**`, statusCode: 302 } },
    '/epg/**': { redirect: { to: `${epgUrl}/**`, statusCode: 302 } },
    // API answers: cached by the CDN with their query (`date`, `q`...). Not `cache`/`isr`: on Vercel these make the
    // route an ISR function, which drops the query
    '/api/**': { cors: true },
    '/api/channels': cdn(600),
    '/api/channels/**': cdn(600),
    '/api/lookup': cdn(600),
    '/api/guides': cdn(900),
    '/api/status': cdn(300),
    '/api/wall': cdn(86400)
  },

  compatibilityDate: '2026-06-30'
})
