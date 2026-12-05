import type { Country, SearchRow } from '#shared/types'

const DOCS = [
  'getting-started', 'getting-started/channels', 'getting-started/usage', 'getting-started/api',
  'getting-started/tv-guides', 'contribute', 'contribute/channels', 'contribute/bulk', 'project/sources',
  'project/automation', 'project/faq'
]

// Every page of the website: home, countries, channels (from the search index), docs, status. The list is cached a
// day; the address is the one asked (a cached handler would not see the real host).
const pages = defineCachedFunction(async () => {
  const [countries, rows] = await Promise.all([
    registryFile<Country[]>('countries.json'),
    registryFile<SearchRow[]>('search.json')
  ])
  return ['/', '/countries', '/status', ...DOCS.map(d => `/docs/${d}`),
    ...countries.map(c => `/countries/${c.code}`), ...rows.map(r => `/channels/${r[0]}`)]
}, { name: 'sitemap', maxAge: 86400, swr: false })   // not swr: cut on Workers (nuxt.config.ts, api())

export default defineEventHandler(async (event) => {
  const origin = getRequestURL(event).origin
  const paths = await pages()
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + paths.map(p => `<url><loc>${origin}${p}</loc></url>`).join('\n')
    + '\n</urlset>\n'
})
