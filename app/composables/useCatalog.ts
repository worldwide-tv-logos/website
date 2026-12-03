// Data of the website (built by `uv run logos export`) and helpers shared by the pages.

export type { ApiLogo, Channel, Country, CountryData, Feed, Logo, SearchRow } from '#shared/types'

/** Flag image of a country (iptv-org uses UK where flag sets use GB). */
export function flagUrl(code: string): string {
  return `https://flagcdn.com/w80/${({ uk: 'gb' } as Record<string, string>)[code] || code}.png`
}

/** Channels of the search index matching a term: name or ID, without accents; channels with a logo first. */
export function searchChannels(index: SearchRow[] | null | undefined, term: string, limit = 20): SearchRow[] {
  const t = fold(term.trim())
  if (t.length < 2 || !index) return []
  const out: SearchRow[] = []
  for (const row of index) {
    if (fold(row[1]).includes(t) || row[0].toLowerCase().includes(t) || (row[4] ?? '').toLowerCase().includes(t)) out.push(row)
    if (out.length >= limit * 3) break
  }
  return out.sort((a, b) => Number(b[3] > 0) - Number(a[3] > 0)).slice(0, limit)
}

export const REPO = 'https://github.com/worldwide-tv-logos/database'
export const EPG_REPO = 'https://github.com/worldwide-tv-logos/epg'
export const SITE = 'https://worldwide-tv-logos.github.io/database/'

/** A file published by database (registry) or epg (guides), on GitHub Pages. Fetched by the server when the page is
 * rendered (the pages are cached), unless `server: false` (large files, loaded in the browser when needed). */
export function useDataFile<T>(repo: 'registry' | 'epg', path: MaybeRefOrGetter<string>,
  options: { immediate?: boolean, server?: boolean, lazy?: boolean } = {}) {
  const config = useRuntimeConfig().public
  const base = repo === 'registry' ? config.registryUrl : config.epgUrl
  return useFetch<T>(() => `${base}/${toValue(path)}`, {
    key: `${repo}:${toValue(path)}`,
    ...options
  })
}

/** Lowercase text without accents, for filters. */
export function fold(s: string | null | undefined): string {
  return String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Our ID of a channel, or of one of its editions. */
export function logoId(channel: string, feed?: string | null): string {
  return feed || channel
}

/** The channel in the side panel of its country page. */
export function channelLink(id: string, cc: string) {
  return { path: `/countries/${cc.toLowerCase()}`, query: { channel: id } }
}

/** The page of a channel (or of an edition). */
export function channelPage(id: string) {
  return `/channels/${id}`
}

/** Quality and timeshift versions of a channel (TF1@HD, Boomerang@Plus1) always use the channel logo (same rule as the harvest). */
export const QUALITY_FEED = /^(SD|HD|FHD|UHD|QHD|4K|8K|HDR|H265|HEVC|1080p?|720p?|Plus\d+)$/i

export function mainLogo(ch: Channel, feed: string | null = null): Logo | undefined {
  return ch.logos.find(l => (l.feed || null) === feed && !l.variant)
}

export function whiteLogo(ch: Channel, feed: string | null = null): Logo | undefined {
  return ch.logos.find(l => (l.feed || null) === feed && l.variant === 'white')
}

/** Logo to show on a dark tile: the white variant when there is one. */
export function darkLogo(ch: Channel, feed: string | null = null): Logo | undefined {
  return whiteLogo(ch, feed) || mainLogo(ch, feed)
}

/** Logo shown on a channel card: its own, else the one of any edition. */
export function cardLogo(ch: Channel): Logo | undefined {
  return darkLogo(ch) || ch.logos.find(x => x.variant === 'white') || ch.logos.find(x => !x.variant)
}

function form(template: string, fields: Record<string, string>): string {
  return `${REPO}/issues/new?${new URLSearchParams({ template, ...fields }).toString()}`
}

function ids(c: string, f?: string | null): Record<string, string> {
  return { channel_id: f || c }
}

/** Issue forms, prefilled with the channel and the edition. */
export const forms = {
  add: (c: string, f?: string | null) => form('01_logos_add.yml', { title: `Add logo: ${logoId(c, f)}`, ...ids(c, f) }),
  edit: (c: string, f?: string | null) => form('02_logos_edit.yml', { title: `Edit logo: ${logoId(c, f)}`, ...ids(c, f) }),
  remove: (c: string, f?: string | null) => form('03_logos_remove.yml', { title: `Remove logo: ${logoId(c, f)}`, ...ids(c, f) }),
  request: (c: string, f?: string | null) => form('04_logos_request.yml', { title: `Logo wanted: ${logoId(c, f)}`, ...ids(c, f) }),
  channelAdd: (cc: string) => form('07_channels_add.yml', { title: 'Add channel: ', country: cc })
}

/** Time of a programme in the visitor's locale and time zone (21:00 in France, 9:00 PM in the US). */
export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}
