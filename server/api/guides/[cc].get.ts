import type { GuideDay } from '#shared/types'

// The channels of a country that have a TV guide, with what is on now and next (today's file of the country):
// for the badges and the "on now" line of the channel cards.
export default defineEventHandler(async (event) => {
  const cc = getRouterParam(event, 'cc') ?? ''
  if (!/^[a-z]{2}$/.test(cc)) throw createError({ statusCode: 400, statusMessage: 'A country is two letters' })
  const index = await guideIndex()
  const country = index.countries[cc]
  const channels: Record<string, { now?: { title: string, start: string, stop?: string }, next?: { title: string, start: string } }> = {}
  for (const [id, c] of Object.entries(index.channels)) {
    if (c.country === cc) channels[id] = {}
  }
  const today = new Date().toISOString().slice(0, 10)
  if (country?.days.includes(today)) {
    const file = await epgFile<GuideDay>(`${cc}/${today}.json`)
    const now = Date.now()
    for (const c of file.channels) {
      const i = c.programmes.findIndex(p => Date.parse(p.start) <= now && (!p.stop || Date.parse(p.stop) > now))
      if (i < 0 || !channels[c.id]) continue
      const p = c.programmes[i]!
      const n = c.programmes[i + 1]
      channels[c.id] = {
        now: { title: p.title, start: p.start, stop: p.stop },
        next: n ? { title: n.title, start: n.start } : undefined
      }
    }
  }
  return { country: cc, days: country?.days ?? [], channels }
})
