import { z } from 'zod'
import type { GuideDay, ProgrammesAnswer } from '#shared/types'

const query = z.object({ date: z.string().regex(DATE).optional() })

// The programmes of a channel for one day (UTC; default: today, else the nearest day of its guide). An edition
// without a guide of its own gets the channel's.
export default defineEventHandler(async (event): Promise<ProgrammesAnswer> => {
  const id = getRouterParam(event, 'id') ?? ''
  if (!ID.test(id)) throw createError({ statusCode: 400, statusMessage: 'A channel ID looks like ch_xxxxxxxxxx' })
  const { date } = await getValidatedQuery(event, query.parse)
  const index = await guideIndex()
  let key = id
  if (!index.channels[key]) {
    const found = await findChannel(id)
    if (found && index.channels[found.channel.id]) key = found.channel.id
  }
  const guide = index.channels[key]
  if (!guide) throw createError({ statusCode: 404, statusMessage: `No TV guide for ${id}` })
  const today = new Date().toISOString().slice(0, 10)
  const day = date ?? (guide.days.includes(today) ? today : guide.days.find(d => d > today) ?? guide.days.at(-1))
  if (!day || !guide.days.includes(day)) {
    throw createError({ statusCode: 404, statusMessage: `No programmes of ${id} on ${date}` })
  }
  const file = await epgFile<GuideDay>(`${guide.country}/${day}.json`)
  const channel = file.channels.find(c => c.id === key)
  return { channel: key, date: day, days: guide.days, source: guide.source, derived: derivedOf(index, key),
    programmes: channel?.programmes ?? [] }
})
