// Links of the first website used hash routes: #/api, #/<cc>, #/<cc>/<channel id>. They keep working: once the
// app is mounted (a navigation before it is ignored), the visitor goes to the page they meant.
export default defineNuxtPlugin((nuxtApp) => {
  const hash = window.location.hash
  if (!hash.startsWith('#/')) return
  const parts = hash.slice(2).split('/').filter(Boolean).map(decodeURIComponent)
  let to = '/'
  if (parts[0] === 'api') to = '/docs/getting-started/api'
  else if (parts.length >= 2) to = `/channels/${parts.slice(1).join('/')}`
  else if (parts.length === 1) to = `/countries/${parts[0]!.toLowerCase()}`
  nuxtApp.hook('app:mounted', () => {
    useRouter().replace(to)
  })
})
