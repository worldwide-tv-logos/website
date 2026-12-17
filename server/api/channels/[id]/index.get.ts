import type { ChannelAnswer } from '#shared/types'

// One channel (or the channel of an edition) with its logos, editions, country, category (named in the country's
// language), time zone and the days of its TV guide.
export default defineEventHandler(async (event): Promise<ChannelAnswer> => {
  const id = getRouterParam(event, 'id') ?? ''
  if (!ID.test(id)) throw createError({ statusCode: 400, statusMessage: 'A channel ID looks like ch_xxxxxxxxxx' })
  const found = await findChannel(id)
  if (!found) throw createError({ statusCode: 404, statusMessage: `No channel ${id}` })
  const index = await guideIndex().catch(() => null)
  const key = index?.channels[id] ? id : found.channel.id
  const guide = index?.channels[key]
  const category = found.channel.category
    ? (await categoriesFor(found.country.languages)).find(c => c.id === found.channel.category) ?? null
    : null
  return {
    channel: found.channel,
    feed: found.feed,
    country: { code: found.country.code, name: found.country.name, flag: found.country.flag },
    guide: guide && index ? { days: guide.days, source: guide.source, derived: derivedOf(index, key) } : null,
    timeshift: found.feed?.timeshift ?? null,
    category,
    timezone: found.feed?.timezone ?? found.channel.timezone ?? null
  }
})
