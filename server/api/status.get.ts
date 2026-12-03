import type { Country, GuideStatus } from '#shared/types'

// Freshness of the data: the registry (countries.json) and the last pass of the TV guides (epg status.json).
export default defineEventHandler(async () => {
  const [countries, status, index] = await Promise.all([
    registryFile<Country[]>('countries.json'),
    epgFile<GuideStatus>('status.json', 5),
    guideIndex()
  ])
  const sources = Object.entries(status.sources).map(([id, s]) => ({
    id, ok: s.ok, provider: s.provider, channels: s.channels ?? 0, mapped: s.mapped ?? 0, chosen: s.chosen ?? 0
  }))
  return {
    registry: {
      countries: countries.length,
      channels: countries.reduce((n, c) => n + c.channels, 0),
      logos: countries.reduce((n, c) => n + c.logos, 0)
    },
    guides: {
      generated: status.generated,
      age_hours: Math.round((Date.now() - Date.parse(status.generated)) / 360_000) / 10,
      countries: Object.keys(index.countries).length,
      channels: Object.keys(index.channels).length,
      sources,
      failed: sources.filter(s => !s.ok).map(s => s.id),
      disagreements: status.consistency?.disagreements.length ?? 0
    }
  }
})
