import type { CategoryName, CategoryRecord } from '../utils/category'

// Records published by the data repositories. database: countries.json, countries/<cc>.json, categories.json,
// search.json, logos.json;
// epg: index.json, <cc>/<date>.json, status.json, mapping.json.

export interface Country {
  code: string
  name: string
  flag: string
  channels: number
  logos: number
}

export interface Logo {
  feed: string | null
  variant: string | null
  url: string
  width: number
  height: number
  updated: string
}

export interface Feed {
  id: string
  slug: string
  country: string
  closed: boolean
  name: string
  is_main: boolean
  format: string | null
  /** a timeshift channel ("TF1 +1"): the hours its channel is shifted by */
  timeshift?: number | null
  /** IANA time zone of its schedule ("Europe/Paris"); missing: its channel's */
  timezone?: string | null
}

export interface Channel {
  id: string
  slug: string
  iptv: string | null
  country: string
  name: string
  alt_names: string[] | null
  network: string | null
  /** iptv-org's categories */
  categories: string[] | null
  /** our category: a code of categories.json (one per channel; an edition takes its channel's) */
  category?: string | null
  /** IANA time zone of its schedule ("Europe/Paris") */
  timezone?: string | null
  website: string | null
  launched: string | null
  closed: string | null
  replaced_by: string | null
  replaced_by_country: string | null
  parent?: string | null
  parent_country?: string | null
  feeds: Feed[]
  logos: Logo[]
}

export interface CountryData {
  code: string
  name: string
  flag: string
  /** ISO 639-1 codes (`pt-br` too), the main one first: the category names are shown in the first one found */
  languages?: string[]
  channels: Channel[]
}

/** database categories.json */
export interface CategoriesFile {
  version: number
  categories: CategoryRecord[]
}

/** [id, name, country code, number of logos, other IDs: iptv-org, Wikidata, TV guides, editions] */
export type SearchRow = [string, string, string, number, string?]

/** One record of logos.json. */
export interface ApiLogo {
  channel: string
  slug: string | null
  iptv: string | null
  parent: string | null
  variant: string | null
  url: string
  width: number
  height: number
  country: string
  updated: string
}

/** epg index.json */
export interface GuideIndex {
  generated: string
  files: { xmltv: string, json: string }
  days: string[]
  countries: Record<string, { days: string[], channels: number }>
  channels: Record<string, { country: string, name: string, source: string, derived?: Derived, days: string[] }>
}

/** Where a derived guide comes from (epg): a timeshift of `from`, or the guide of `from` (`approx`: a close
 *  schedule only). `name`: the name of `from`, added by the API. */
export interface Derived {
  from: string
  timeshift?: number
  kind?: 'same' | 'approx'
  name?: string
}

export interface Programme {
  start: string
  stop?: string
  title: string
  subtitle?: string
  desc?: string
  categories?: string[]
  /** as shown ("S2 E5"); episode_ns: XMLTV numbering from 0 ("1.4.") */
  episode?: string
  episode_ns?: string
  icon?: string
  /** other images (posters, backdrops) */
  images?: string[]
  /** people by role: director, actor ("Name (Role)"), writer, adapter, producer, composer, editor, presenter,
   *  commentator, guest */
  credits?: Partial<Record<CreditRole, string[]>>
  /** year of production */
  date?: string
  countries?: string[]
  ratings?: { system: string, value: string }[]
  star_ratings?: { system: string, value: string }[]
  keywords?: string[]
  review?: string
  quality?: string
  new?: boolean
  live?: boolean
  premiere?: boolean
  previously_shown?: boolean
  /** inherited from a channel with a close schedule only */
  approx?: boolean
}

export type CreditRole = 'director' | 'actor' | 'writer' | 'adapter' | 'producer' | 'composer' | 'editor'
  | 'presenter' | 'commentator' | 'guest'

/** epg <cc>/<date>.json */
export interface GuideDay {
  country: string
  date: string
  channels: { id: string, name: string, logo: string | null, derived?: Derived, programmes: Programme[] }[]
}

/** epg status.json */
export interface GuideStatus {
  generated: string
  sources: Record<string, { ok: boolean, provider: string, channels?: number, mapped?: number, chosen?: number,
    error?: string }>
  consistency?: { compared: number, disagreements: unknown[] }
}

/** epg mapping.json: per guide feed, guide ID -> [our channel ID, how it was matched] */
export interface GuideMapping {
  generated: string
  feeds: Record<string, { mapped: Record<string, [string, string]>, unmapped: Record<string, string>,
    closed?: Record<string, unknown> }>
}

/** Answer of /api/channels/<id> */
export interface ChannelAnswer {
  channel: Channel
  /** the edition asked for, when the ID is an edition's */
  feed: Feed | null
  country: { code: string, name: string, flag: string }
  guide: { days: string[], source: string, derived: Derived | null } | null
  /** the hours its channel is shifted by, for a timeshift channel */
  timeshift: number | null
  /** its category, named in the country's language */
  category: CategoryName | null
  /** IANA time zone of its schedule: the edition's, else the channel's */
  timezone: string | null
}

/** Answer of /api/channels/<id>/programmes */
export interface ProgrammesAnswer {
  channel: string
  date: string
  days: string[]
  source: string
  derived: Derived | null
  programmes: Programme[]
}

/** What is on a channel now and next (from today's guide). */
export interface OnAir {
  now?: { title: string, start: string, stop?: string }
  next?: { title: string, start: string }
}

/** Answer of /api/guides/<cc>: the channels of a country with a TV guide. */
export interface GuideCountry {
  country: string
  days: string[]
  channels: Record<string, OnAir>
}

/** A channel in the light list of a country (/api/countries/<cc>). */
export interface ChannelRow {
  id: string
  name: string
  alt_names: string[] | null
  /** our category (a code of categories.json) */
  category: string | null
  closed: string | null
  /** the logo shown on its card */
  logo: string | null
  /** number of logos (channel and editions) */
  logos: number
  /** IDs of its editions */
  feeds: string[]
}

export interface CountryList {
  code: string
  name: string
  flag: string
  /** the categories its channels have, in display order, named in the country's language */
  categories: CategoryName[]
  channels: ChannelRow[]
}
