// Contract of the published files read by the website (workflow `contract`, every day): each file of database and
// epg still has the fields the pages and the API use (shared/types/index.ts). With SITE_URL, the live website is
// checked too. Exits with 1 and lists every broken field. Node 24, no dependency.
const REGISTRY = process.env.NUXT_PUBLIC_REGISTRY_URL || 'https://cdn.worldwide-tv.dev/database'
const EPG = process.env.NUXT_PUBLIC_EPG_URL || 'https://cdn.worldwide-tv.dev/epg'
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '')

const errors = []
const check = (ok, what) => { if (!ok) errors.push(what) }
const types = (obj, fields, where) => {
  for (const [key, type] of Object.entries(fields)) {
    const value = obj?.[key]
    const ok = type === 'array' ? Array.isArray(value) : type.endsWith('?') ? value == null || typeof value === type.slice(0, -1) : typeof value === type
    check(ok, `${where}: field \`${key}\` should be ${type}, is ${Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value}`)
  }
}

async function get(url, json = true) {
  const r = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!r.ok) {
    // the start of the body and the Cloudflare ray tell who answered: an error page of Cloudflare says
    // "error code: <n>" (1102: the Worker went over its CPU or memory limit), one of the website is JSON
    const body = (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)
    throw new Error(`${url}: HTTP ${r.status} (cf-ray ${r.headers.get('cf-ray') ?? '-'}) ${body}`)
  }
  return json ? r.json() : r.text()
}

async function step(name, fn) {
  try {
    await fn()
  } catch (e) {
    errors.push(`${name}: ${e.message}`)
  }
}

let frChannel
await step('countries.json', async () => {
  const countries = await get(`${REGISTRY}/countries.json`)
  check(Array.isArray(countries) && countries.length > 100, 'countries.json: fewer than 100 countries')
  types(countries[0], { code: 'string', name: 'string', flag: 'string', channels: 'number', logos: 'number' }, 'countries.json[0]')
})
await step('countries/fr.json', async () => {
  const fr = await get(`${REGISTRY}/countries/fr.json`)
  types(fr, { code: 'string', name: 'string', languages: 'array', channels: 'array' }, 'countries/fr.json')
  const ch = fr.channels.find(c => c.logos.length && c.feeds.length) ?? fr.channels[0]
  frChannel = ch?.id
  types(ch, { id: 'string', slug: 'string', name: 'string', country: 'string', iptv: 'string?', website: 'string?',
    closed: 'string?', category: 'string?', timezone: 'string?', feeds: 'array', logos: 'array' }, 'countries/fr.json channel')
  check(fr.channels.some(c => c.category) && fr.channels.some(c => c.timezone),
    'countries/fr.json: no channel has a category or a time zone')
  if (ch?.logos[0]) types(ch.logos[0], { url: 'string', width: 'number', height: 'number', updated: 'string' }, 'logo')
  if (ch?.feeds[0]) types(ch.feeds[0], { id: 'string', name: 'string', is_main: 'boolean' }, 'feed')
})
await step('categories.json', async () => {
  const file = await get(`${REGISTRY}/categories.json`)
  check(Array.isArray(file.categories) && file.categories.length > 0, 'categories.json: no categories')
  for (const c of file.categories ?? []) {
    types(c, { id: 'string', labels: 'object' }, `categories.json ${c?.id}`)
    check(typeof c?.labels?.en === 'string', `categories.json ${c?.id}: no English label`)
  }
})
await step('search.json', async () => {
  const rows = await get(`${REGISTRY}/search.json`)
  check(Array.isArray(rows) && rows.length > 10000, 'search.json: fewer than 10000 rows')
  const r = rows[0]
  check(typeof r[0] === 'string' && typeof r[1] === 'string' && typeof r[2] === 'string' && typeof r[3] === 'number',
    'search.json: a row is not [id, name, country, logos, other IDs]')
})
await step('logos.json', async () => {
  const logos = await get(`${REGISTRY}/logos.json`)
  types(logos[0], { channel: 'string', url: 'string', width: 'number', height: 'number', country: 'string' }, 'logos.json[0]')
})
await step('epg index.json', async () => {
  const index = await get(`${EPG}/index.json`)
  types(index, { generated: 'string', days: 'array' }, 'index.json')
  check(index.files?.json?.includes('{country}') && index.files?.json?.includes('{date}'), 'index.json: files.json template')
  check(index.files?.xmltv?.includes('{country}') && index.files?.xmltv?.includes('{date}'), 'index.json: files.xmltv template')
  const fr = index.countries?.fr
  check(fr && Array.isArray(fr.days) && typeof fr.channels === 'number', 'index.json: countries.fr {days, channels}')
  const [id, ch] = Object.entries(index.channels ?? {})[0] ?? []
  types(ch, { country: 'string', name: 'string', source: 'string', days: 'array' }, `index.json channels.${id}`)
  const day = fr?.days.at(-1)
  if (day) {
    const file = await get(index.files.json.replace('{country}', 'fr').replace('{date}', day))
    const c = file.channels?.find(x => x.programmes?.length)
    types(c, { id: 'string', name: 'string', programmes: 'array' }, `fr/${day}.json channel`)
    types(c?.programmes[0], { start: 'string', title: 'string' }, `fr/${day}.json programme`)
  }
})
await step('epg status.json', async () => {
  const status = await get(`${EPG}/status.json`)
  types(status, { generated: 'string', sources: 'object' }, 'status.json')
  const [id, s] = Object.entries(status.sources ?? {})[0] ?? []
  types(s, { ok: 'boolean', provider: 'string' }, `status.json sources.${id}`)
})
await step('epg mapping.json', async () => {
  const mapping = await get(`${EPG}/mapping.json`)
  const [id, feed] = Object.entries(mapping.feeds ?? {})[0] ?? []
  types(feed, { mapped: 'object', unmapped: 'object' }, `mapping.json feeds.${id}`)
  const hit = Object.values(feed?.mapped ?? {})[0]
  check(Array.isArray(hit) && typeof hit[0] === 'string', 'mapping.json: mapped value is not [channel, how]')
})

if (SITE) {
  for (const path of ['/api/health', '/', '/countries/fr', '/status', '/docs/getting-started',
    ...(frChannel ? [`/channels/${frChannel}`, `/api/channels/${frChannel}`] : [])]) {
    await step(`website ${path}`, () => get(`${SITE}${path}`, false))
  }
  // the query reaches the API (a cache rule of the host could drop it)
  await step('website API query', async () => {
    const found = await get(`${SITE}/api/channels?q=france`)
    check(found.channels?.length > 0, 'website /api/channels?q=france: no channel')
    const index = await get(`${EPG}/index.json`)
    const [id, ch] = Object.entries(index.channels).find(([, c]) => c.days.length > 1) ?? []
    if (id) {
      const day = ch.days[0]
      const answer = await get(`${SITE}/api/channels/${id}/programmes?date=${day}`)
      check(answer.date === day, `website /api/channels/${id}/programmes?date=${day} answers ${answer.date}`)
    }
  })
}

if (errors.length) {
  console.log(`Broken (${errors.length}):\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
console.log(`All published files follow the contract${SITE ? `; ${SITE} answers` : ''}.`)
