// Storage of the cached pages and API answers (Nitro's `cache` mount) in the Cache API of Cloudflare
// (`caches.default`), in place of Workers KV. KV allows 1,000 writes a day on the free plan: the limit was reached
// every day (2026-12-17), every write failed after it, and every request was rendered again (no 304, a render for
// each visit). The Cache API has no such limit and costs nothing; it is kept per Cloudflare location, so each
// location renders a page once per `maxAge`. It cannot list or clear keys: the entries end with their time
// (`maxAge` of routeRules), and the pages of a build are keyed by that build (see page() in nuxt.config.ts).
import { defineDriver } from 'unstorage'

// A Cache API key is a URL; this host is never fetched.
const ORIGIN = 'https://nitro-cache.internal/'
// Used when Nitro gives no time (an entry with `swr`, none here)
const DEFAULT_TTL = 3600

function request(key: string) {
  return new Request(ORIGIN + encodeURIComponent(key))
}

function cache(): Cache | undefined {
  return (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default
}

export default defineDriver(() => ({
  name: 'cloudflare-cache-api',
  async hasItem(key) {
    return !!(await cache()?.match(request(key)))
  },
  async getItem(key) {
    const res = await cache()?.match(request(key))
    return res ? await res.text() : null
  },
  async setItem(key, value, opts) {
    const ttl = Math.max(1, Math.floor(Number(opts?.ttl) || DEFAULT_TTL))
    await cache()?.put(request(key), new Response(value, {
      headers: { 'cache-control': `max-age=${ttl}`, 'content-type': 'application/json' }
    }))
  },
  async removeItem(key) {
    await cache()?.delete(request(key))
  },
  getKeys() {
    return []
  }
}))
