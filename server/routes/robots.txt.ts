// robots.txt with the absolute address of the sitemap (the domain is the one asked).
export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${getRequestURL(event).origin}/sitemap.xml\n`
})
