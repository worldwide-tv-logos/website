import type { CategoriesFile, Channel, CountryData, Derived, Feed, GuideIndex, SearchRow } from '#shared/types'

// Files published by database and epg, kept in memory for a while per server instance (the API answers and the
// pages are cached too, see routeRules).
const cache = new Map<string, { at: number, data: Promise<unknown> }>()

function cached<T>(url: string, minutes: number): Promise<T> {
  const hit = cache.get(url)
  if (hit && Date.now() - hit.at < minutes * 60_000) return hit.data as Promise<T>
  const data = $fetch<T>(url, { responseType: 'json', timeout: 60_000 })
  cache.set(url, { at: Date.now(), data })
  data.catch(() => cache.delete(url))       // a failed download is retried at the next request
  if (cache.size > 40) cache.delete(cache.keys().next().value!)
  return data
}

export function registryFile<T>(path: string, minutes = 10): Promise<T> {
  return cached<T>(`${useRuntimeConfig().public.registryUrl}/${path}`, minutes)
}

export function epgFile<T>(path: string, minutes = 15): Promise<T> {
  return cached<T>(`${useRuntimeConfig().public.epgUrl}/${path}`, minutes)
}

export function fold(s: string | null | undefined): string {
  return String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** The search row of a channel or of one of its editions (our IDs). */
export async function findRow(id: string): Promise<SearchRow | undefined> {
  const rows = await registryFile<SearchRow[]>('search.json')
  return rows.find(r => r[0] === id) ?? rows.find(r => (r[4] ?? '').split(' ').includes(id))
}

/** A channel by its ID or the ID of one of its editions, with its country file. */
export async function findChannel(id: string): Promise<{ channel: Channel, feed: Feed | null, country: CountryData } | null> {
  const row = await findRow(id)
  if (!row) return null
  const country = await registryFile<CountryData>(`countries/${row[2]}.json`)
  const channel = country.channels.find(c => c.id === row[0])
  if (!channel) return null
  return { channel, feed: channel.feeds.find(f => f.id === id) ?? null, country }
}

/** A derived guide of the index, with the name of the channel it comes from. */
export function derivedOf(index: GuideIndex, id: string): Derived | null {
  const d = index.channels[id]?.derived
  return d ? { ...d, name: index.channels[d.from]?.name } : null
}

export function guideIndex(): Promise<GuideIndex> {
  return epgFile<GuideIndex>('index.json')
}

export const ID = /^ch_[0-9a-z]{6,20}$/
export const DATE = /^\d{4}-\d{2}-\d{2}$/

/** The categories, in display order, named in the first of these languages that has a name (else English); none
 *  when categories.json cannot be read (the pages then show no category). */
export async function categoriesFor(languages?: readonly string[] | null): Promise<CategoryName[]> {
  const file = await registryFile<CategoriesFile>('categories.json', 60).catch(() => null)
  return categoryNames(file?.categories ?? [], languages)
}
