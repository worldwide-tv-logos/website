import { z } from 'zod'
import type { GuideMapping } from '#shared/types'

const query = z.object({
  guide: z.string().trim().min(1).max(200),
  source: z.string().trim().max(100).optional()
})

// Our channel for a channel ID of a TV guide (epg mapping.json), in one guide feed or in all of them.
export default defineEventHandler(async (event) => {
  const { guide, source } = await getValidatedQuery(event, query.parse)
  const mapping = await epgFile<GuideMapping>('mapping.json', 60)
  if (source && !mapping.feeds[source]) throw createError({ statusCode: 404, statusMessage: `No guide feed ${source}` })
  const feeds = source ? [source] : Object.keys(mapping.feeds)
  const matches = []
  for (const feed of feeds) {
    const hit = mapping.feeds[feed]!.mapped[guide]
    if (hit) matches.push({ source: feed, channel: hit[0], how: hit[1] })
    else if (guide in mapping.feeds[feed]!.unmapped) matches.push({ source: feed, channel: null, how: 'unmapped' })
  }
  return { guide, matches }
})
