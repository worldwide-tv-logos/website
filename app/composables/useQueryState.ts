// State of a page kept in its address (?page=4&mode=logo): going back, reloading or sharing the link gives the same
// view. Changes replace the current history entry (no new entry per click).

export function useQueryState() {
  const route = useRoute()
  const router = useRouter()

  function get(key: string): string {
    const value = route.query[key]
    return typeof value === 'string' ? value : ''
  }

  /** Sets several keys at once (an empty value removes the key). */
  function set(patch: Record<string, string | undefined>) {
    const query: Record<string, string> = {}
    for (const [k, v] of Object.entries({ ...route.query, ...patch })) {
      if (typeof v === 'string' && v !== '') query[k] = v
    }
    return router.replace({ query })
  }

  return { get, set }
}
