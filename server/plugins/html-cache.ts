// A page names the CSS and JS files of its build, and a deployment removes the files of the build before: the browser
// must ask again for a page before showing it from its cache (`no-cache`, answered by a 304 while the page has not
// changed). The `max-age` Nitro gives to a page cached in KV (routeRules, see page() in nuxt.config.ts) is for the
// server only; sent to the browser, it let it show for up to an hour a page of a former build whose files were gone.
export default defineNitroPlugin((nitroApp) => {
  // A page cached in KV: Nitro writes `max-age` on its 200 and on its 304, and a 304 ends the request before
  // `beforeResponse`; the header is replaced as it is written. Only the answer to the browser is changed: the entry
  // kept in KV is made on an event of its own.
  nitroApp.hooks.hook('request', (event) => {
    if (!getRouteRules(event).cache?.group?.startsWith('pages/')) return
    const res = event.node.res
    const setHeader = res.setHeader.bind(res)
    res.setHeader = (name, value) =>
      setHeader(name, name.toLowerCase() === 'cache-control' ? 'no-cache' : value)
  })
  // Any other page (an error page, a page not cached)
  nitroApp.hooks.hook('beforeResponse', (event) => {
    const type = getResponseHeader(event, 'content-type')
    if (typeof type === 'string' && type.startsWith('text/html')) {
      setResponseHeader(event, 'cache-control', 'no-cache')
    }
  })
})
