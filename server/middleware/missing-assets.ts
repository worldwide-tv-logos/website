// A file of the build (/_nuxt/) that reaches the server does not exist: Cloudflare serves the files of the deployed
// build before the Worker runs. Such a request comes from a page of a former build (its files are removed at each
// deployment) or is sent in the minutes a deployment takes to reach every Cloudflare location. Its 404 must never be
// kept: Cloudflare would put on it the `immutable` header of the build files, the browser kept that 404 for a year and
// every page failed after hydration ("Failed to fetch dynamically imported module", seen on 2026-12-17).
// The files of the build are made to fall through to the server in nuxt.config.ts (`nitro:config`).
export default defineEventHandler((event) => {
  if (import.meta.dev || !event.path.startsWith('/_nuxt/')) return
  setResponseStatus(event, 404)
  setResponseHeaders(event, { 'cache-control': 'no-store', 'content-type': 'text/plain;charset=utf-8' })
  return 'Not found'
})
