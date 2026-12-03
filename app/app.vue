<script setup lang="ts">
import { refDebounced } from '@vueuse/core'
import type { ContentNavigationItem } from '@nuxt/content'

const { seo } = useAppConfig()

// the docs are read by the server (/api/content/*): the browser never loads the database engine of Nuxt Content
const { data: navigation } = await useFetch<ContentNavigationItem[]>('/api/content/navigation', { key: 'navigation' })

useSeoMeta({
  titleTemplate: (t?: string) => t ? `${t} | ${seo?.siteName}` : seo?.siteName,
  description: 'Clean TV channel logos from all over the world, under a channel ID that never changes: transparent, trimmed, high resolution.',
  ogSiteName: seo?.siteName
})

provide('navigation', navigation)

// one search (⌘K) for the channels and the documentation: channels by name or any of their IDs from the API (as you
// type), docs from Nuxt Content. When channels are found they come first: the search component would list the docs
// before them, so the docs are left out then
const searchTerm = ref('')
const { open } = useContentSearch()
const { data: files, execute: loadDocs, status: docsStatus } = useFetch('/api/content/search', {
  key: 'docs-search', server: false, immediate: false
})
watch(open, (value) => {
  if (value && docsStatus.value === 'idle') loadDocs()
})
const term = refDebounced(computed(() => searchTerm.value.trim()), 200)
type Hit = { id: string, name: string, country: string, logo: string | null }
const found = ref<Hit[]>([])
const status = ref<'idle' | 'pending'>('idle')
watch(term, async (q) => {
  if (q.length < 2) {
    found.value = []
    return
  }
  status.value = 'pending'
  try {
    const answer = await $fetch<{ channels: Hit[] }>('/api/channels', { query: { q, limit: 12 } })
    if (q === term.value) found.value = answer.channels
  } catch {
    found.value = []
  } finally {
    if (q === term.value) status.value = 'idle'
  }
})
const hits = computed(() => term.value.length >= 2 ? found.value : [])
const groups = computed(() => hits.value.length
  ? [{
      id: 'channels',
      label: 'Channels',
      ignoreFilter: true,
      items: hits.value.map(c => ({
        label: c.name,
        suffix: `${c.country.toUpperCase()} · ${c.id}`,
        to: channelPage(c.id),
        // the logo (made for light backgrounds) on a light tile, else the flag of the country
        avatar: c.logo
          ? { src: c.logo, alt: c.name, size: 'md' as const,
              ui: { root: 'rounded-md bg-white', image: 'object-contain p-0.5' } }
          : { src: flagUrl(c.country), alt: c.country.toUpperCase(), size: 'md' as const }
      }))
    }]
  : [])

const searchLinks = [
  { label: 'Countries', icon: 'i-lucide-globe', to: '/countries' },
  { label: 'API', icon: 'i-lucide-braces', to: '/docs/getting-started/api' },
  { label: 'Contribute', icon: 'i-lucide-hand-heart', to: '/docs/contribute' }
]
</script>

<template>
  <UApp>
    <NuxtLoadingIndicator color="var(--ui-primary)" />

    <AppHeader />

    <UMain>
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </UMain>

    <AppFooter />

    <ClientOnly>
      <LazyUContentSearch
        v-model:search-term="searchTerm"
        :files="hits.length ? [] : files"
        :navigation="hits.length ? [] : navigation"
        :links="searchLinks"
        :groups="groups"
        :loading="status === 'pending'"
        :fuse="{ resultLimit: 40 }"
        placeholder="Search a channel (name, ID, TV guide ID) or the docs"
      />
    </ClientOnly>
  </UApp>
</template>
