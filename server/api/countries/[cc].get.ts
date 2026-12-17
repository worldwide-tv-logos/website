import type { Channel, CountryData, CountryList, Logo } from '#shared/types'

// The channels of a country, light: what the grid of the country page shows and filters on (the whole file of a
// country is up to 400 KB; the details of a channel are loaded when it is opened, /api/channels/<id>).
function cardLogo(c: Channel): Logo | undefined {
  const own = c.logos.filter(l => !l.feed)
  return own.find(l => l.variant === 'white') ?? own.find(l => !l.variant)
    ?? c.logos.find(l => l.variant === 'white') ?? c.logos.find(l => !l.variant)
}

export default defineEventHandler(async (event): Promise<CountryList> => {
  const cc = getRouterParam(event, 'cc') ?? ''
  if (!/^[a-z]{2}$/.test(cc)) throw createError({ statusCode: 400, statusMessage: 'A country is two letters' })
  const country = await registryFile<CountryData>(`countries/${cc}.json`).catch(() => null)
  if (!country) throw createError({ statusCode: 404, statusMessage: `No country ${cc}` })
  // the categories its channels have, named in its language (a channel without one is under no category)
  const used = new Set(country.channels.map(c => c.category))
  const categories = (await categoriesFor(country.languages)).filter(c => used.has(c.id))
  return {
    code: country.code,
    name: country.name,
    flag: country.flag,
    categories,
    channels: country.channels.map(c => ({
      id: c.id,
      name: c.name,
      alt_names: c.alt_names?.length ? c.alt_names : null,
      category: c.category ?? null,
      closed: c.closed,
      logo: cardLogo(c)?.url ?? null,
      logos: c.logos.length,
      feeds: c.feeds.map(f => f.id)
    }))
  }
})
