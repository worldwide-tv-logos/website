import { z } from 'zod'
import type { SearchRow } from '#shared/types'

const query = z.object({
  q: z.string().trim().min(2).max(100),
  country: z.string().regex(/^[a-z]{2}$/).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
})

// Channels by name, our ID, an iptv-org ID, a Wikidata ID or a TV guide ID (the search index of the website):
// exact names first, then names starting with the query, then the others; channels with a logo first.
export default defineEventHandler(async (event) => {
  const { q, country, limit } = await getValidatedQuery(event, query.parse)
  const rows = await registryFile<SearchRow[]>('search.json')
  const t = fold(q)
  const found: { rank: number, row: SearchRow }[] = []
  for (const row of rows) {
    if (country && row[2] !== country) continue
    const name = fold(row[1])
    const ids = (row[4] ?? '').toLowerCase().split(' ')
    const rank = name === t || row[0] === t || ids.includes(t)
      ? 0
      : name.startsWith(t) ? 1 : name.includes(t) || ids.some(x => x.includes(t)) ? 2 : -1
    if (rank >= 0) found.push({ rank, row })
  }
  found.sort((a, b) => a.rank - b.rank || Number(b.row[3] > 0) - Number(a.row[3] > 0)
    || a.row[1].localeCompare(b.row[1]))
  const { registryUrl } = useRuntimeConfig().public
  return {
    total: found.length,
    channels: found.slice(0, limit).map(({ row }) => ({
      id: row[0],
      name: row[1],
      country: row[2],
      logos: row[3],
      logo: row[3] ? `${registryUrl}/logos/${row[0]}.png` : null
    }))
  }
})
