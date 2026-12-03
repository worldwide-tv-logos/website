// Warms the cache of the website after a deployment (workflow `warm`): a deployment empties the page cache of Vercel,
// and the first visitor of each page would wait for it to be rendered (about a second). Asks for the home, the
// countries, every country page, the status and the docs, four at a time. Node 24, no dependency.
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '')
const REGISTRY = process.env.NUXT_PUBLIC_REGISTRY_URL || 'https://worldwide-tv-logos.github.io/database'
if (!SITE) {
  console.log('SITE_URL is not set: nothing to warm')
  process.exit(0)
}

const countries = await (await fetch(`${REGISTRY}/countries.json`)).json()
const paths = ['/', '/countries', '/status', '/docs/getting-started', '/docs/getting-started/api',
  '/docs/getting-started/tv-guides', '/api/wall', '/api/guides',
  ...countries.map(c => `/countries/${c.code}`), ...countries.map(c => `/api/countries/${c.code}`)]

const failed = []
const times = []
async function warm(path) {
  const start = Date.now()
  try {
    const r = await fetch(SITE + path, { signal: AbortSignal.timeout(60_000) })
    await r.arrayBuffer()
    if (!r.ok) failed.push(`${path}: HTTP ${r.status}`)
  } catch (e) {
    failed.push(`${path}: ${e.message}`)
  }
  times.push([Date.now() - start, path])
}

const queue = [...paths]
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) await warm(queue.shift())
}))

times.sort((a, b) => b[0] - a[0])
console.log(`${paths.length} pages warmed; slowest: ${times.slice(0, 5).map(([t, p]) => `${p} ${t} ms`).join(', ')}`)
if (failed.length) {
  console.log(`Failed (${failed.length}):\n- ${failed.join('\n- ')}`)
  process.exit(1)
}
