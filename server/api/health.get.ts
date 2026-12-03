// Health of the website: both data repositories answer.
export default defineEventHandler(async (event) => {
  const checks = await Promise.allSettled([registryFile('countries.json', 1), epgFile('status.json', 1)])
  const ok = checks.every(c => c.status === 'fulfilled')
  if (!ok) setResponseStatus(event, 503)
  return { ok, registry: checks[0].status === 'fulfilled', guides: checks[1].status === 'fulfilled' }
})
