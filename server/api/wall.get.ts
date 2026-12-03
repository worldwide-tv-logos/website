import type { ApiLogo } from '#shared/types'

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

// 54 wide logos of channels from all countries for the wall of the home page (the white version when there is one),
// a fixed mix: logos.json is too large for the browser.
export default defineEventHandler(async () => {
  const logos = await registryFile<ApiLogo[]>('logos.json', 60)
  const byChannel = new Map<string, ApiLogo>()
  for (const l of logos) {
    if (l.parent) continue
    const seen = byChannel.get(l.channel)
    if (!seen || l.variant === 'white') byChannel.set(l.channel, l)
  }
  return [...byChannel.values()]
    .filter(l => l.width / l.height >= 1.2)
    .sort((a, b) => hash(a.channel) - hash(b.channel))
    .slice(0, 54)
    .map(l => ({ channel: l.channel, url: l.url }))
})
