<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'
import type { Channel, Country, CountryData } from '~/composables/useCatalog'
import type { GuideCountry } from '#shared/types'

const PER_PAGE = 48

const route = useRoute()
const cc = computed(() => String(route.params.cc).toLowerCase())

// name of the country in the static page (from the list), then its channels in the browser
const { data: countries } = useDataFile<Country[]>('registry', 'countries.json')
const { data, status, error } = useDataFile<CountryData>('registry', () => `countries/${cc.value}.json`)
const name = computed(() => data.value?.name || countries.value?.find(c => c.code === cc.value)?.name || cc.value.toUpperCase())

useSeoMeta({
  title: () => name.value,
  description: () => `TV channel logos of ${name.value}.`
})

// page, filters and opened channel are in the address (?page=4&q=bein&mode=logo&cat=sports&closed=1&channel=<id>):
// coming back from a channel page, reloading or sharing gives the same view
const state = useQueryState()
const MODES = ['all', 'logo', 'missing', 'guide'] as const
type Mode = typeof MODES[number]
const filter = ref(state.get('q'))
watchDebounced(filter, v => state.set({ q: v.trim() || undefined, page: undefined }), { debounce: 300 })
watch(() => state.get('q'), (v) => {
  if (v !== filter.value.trim()) filter.value = v
})
const mode = computed<Mode>({
  get: () => (MODES as readonly string[]).includes(state.get('mode')) ? state.get('mode') as Mode : 'all',
  set: v => state.set({ mode: v === 'all' ? undefined : v, page: undefined })
})
const categories = computed<string[]>({
  get: () => state.get('cat') ? state.get('cat').split(',') : [],
  set: v => state.set({ cat: v.join(',') || undefined, page: undefined })
})
const closed = computed({
  get: () => state.get('closed') === '1',
  set: (v: boolean) => state.set({ closed: v ? '1' : undefined, page: undefined })
})
const grid = useTemplateRef<HTMLElement>('grid')
const page = computed({
  get: () => Math.max(1, Number(state.get('page')) || 1),
  set: (v: number) => {
    state.set({ page: v > 1 ? String(v) : undefined })
    grid.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})

// channels with a TV guide and what is on now (loaded in the browser: "now" changes all the time)
const { data: guides } = useFetch<GuideCountry>(() => `/api/guides/${cc.value}`, { server: false, lazy: true })
function guideOf(c: Channel) {
  const g = guides.value?.channels
  if (!g) return undefined
  return g[c.id] ?? c.feeds.map(f => g[f.id]).find(Boolean)
}

const onAir = computed(() => (data.value?.channels ?? []).filter(c => !c.closed))
const withLogo = computed(() => onAir.value.filter(c => c.logos.length).length)
const share = computed(() => onAir.value.length ? Math.round(100 * withLogo.value / onAir.value.length) : 0)
const allCategories = computed(() => [...new Set((data.value?.channels ?? []).flatMap(c => c.categories ?? []))].sort())

const list = computed(() => {
  const f = fold(filter.value)
  return (data.value?.channels ?? []).filter(c => (closed.value || !c.closed || c.logos.length)
    && (mode.value === 'all' || (mode.value === 'logo' ? c.logos.length
      : mode.value === 'guide' ? guideOf(c) : !c.logos.length))
    && (!categories.value.length || (c.categories ?? []).some(x => categories.value.includes(x)))
    && (!f || fold(c.name).includes(f) || c.id.toLowerCase().includes(f) || (c.alt_names || []).some(a => fold(a).includes(f))))
    .sort((a, b) => Number(b.logos.length > 0) - Number(a.logos.length > 0)) // stable: by name within each group
})
const pageItems = computed(() => list.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE))

// channel opened in the side panel: ?channel=<id>
const selectedId = computed(() => typeof route.query.channel === 'string' ? route.query.channel : null)
const selected = computed(() => selectedId.value ? data.value?.channels.find(c => c.id === selectedId.value) : undefined)
const panelOpen = computed({
  get: () => !!selectedId.value,
  set: (v: boolean) => {
    if (!v) state.set({ channel: undefined })
  }
})
// the previous and next channels of the list, from the panel
const selectedIndex = computed(() => list.value.findIndex(c => c.id === selectedId.value))
const filtersOpen = ref(false)
const modes = computed(() => [
  { label: 'All', value: 'all' },
  { label: 'With logo', value: 'logo' },
  { label: 'Missing logo', value: 'missing' },
  ...(guides.value && Object.keys(guides.value.channels).length
    ? [{ label: 'With TV guide', value: 'guide', icon: 'i-lucide-calendar-clock' }]
    : [])
])
function step(by: number) {
  const c = list.value[selectedIndex.value + by]
  if (c) state.set({ channel: c.id })
}
</script>

<template>
  <div class="relative isolate">
    <div class="hero-glow -z-10 h-72 opacity-60" />
    <UContainer>
      <UPageHeader :ui="{ root: 'border-none pb-4' }">
        <template #headline>
          <UBreadcrumb :items="[{ label: 'Countries', to: '/countries' }, { label: name }]" />
        </template>
        <template #title>
          <span class="inline-flex items-center gap-3">
            <CountryFlag
              :code="cc"
              :name="name"
              size="lg"
            />
            {{ name }}
          </span>
        </template>
        <template #description>
          <span
            v-if="data"
            class="flex max-w-md flex-col gap-2"
          >
            <span>{{ withLogo }} of {{ onAir.length }} channels on air have a logo. Missing one? Open a channel and use
              Add logo. A channel not listed? <ULink
                :to="forms.channelAdd(cc)"
                target="_blank"
                class="text-primary"
              >Add it</ULink>.</span>
            <UProgress
              :model-value="share"
              size="sm"
              :ui="{ indicator: 'bg-gradient-brand' }"
            />
          </span>
        </template>
      </UPageHeader>

      <UPageBody>
        <div class="space-y-3 rounded-xl border border-default bg-elevated/40 p-3 backdrop-blur">
          <div class="flex flex-wrap items-center gap-3">
            <UInput
              v-model="filter"
              icon="i-lucide-search"
              placeholder="Filter by name or ID"
              aria-label="Filter channels"
              class="min-w-0 flex-1 sm:w-72 sm:flex-none"
            >
              <template
                v-if="filter"
                #trailing
              >
                <UButton
                  icon="i-lucide-x"
                  color="neutral"
                  variant="link"
                  size="xs"
                  aria-label="Clear"
                  @click="filter = ''"
                />
              </template>
            </UInput>
            <!-- phone: categories and closed channels in a drawer -->
            <div class="sm:hidden">
            <UDrawer
              v-model:open="filtersOpen"
              title="Filters"
            >
              <UChip
                :show="categories.length > 0 || closed"
                :text="categories.length + Number(closed)"
                size="xl"
              >
                <UButton
                  icon="i-lucide-sliders-horizontal"
                  label="Filters"
                  color="neutral"
                  variant="outline"
                />
              </UChip>
              <template #body>
                <div class="space-y-4 pb-4">
                  <USelectMenu
                    v-model="categories"
                    :items="allCategories"
                    multiple
                    placeholder="Categories"
                    icon="i-lucide-tags"
                    class="w-full"
                  />
                  <USwitch
                    v-model="closed"
                    label="Closed channels"
                  />
                </div>
              </template>
            </UDrawer>
            </div>
            <USelectMenu
              v-model="categories"
              :items="allCategories"
              multiple
              placeholder="Categories"
              icon="i-lucide-tags"
              class="hidden w-52 sm:flex"
            />
            <USwitch
              v-model="closed"
              label="Closed channels"
              class="hidden sm:ms-auto sm:flex"
            />
          </div>
          <div class="-mx-1 overflow-x-auto px-1">
            <UTabs
              v-model="mode"
              :items="modes"
              :content="false"
              size="sm"
              class="w-max"
            />
          </div>
        </div>

        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          title="This country could not be loaded."
          :actions="[{ label: 'All countries', to: '/countries', color: 'neutral', variant: 'outline' }]"
        />
        <template v-else-if="status === 'success' && data">
          <p
            ref="grid"
            class="scroll-mt-24 text-sm text-muted"
          >
            {{ list.length }} channel{{ list.length === 1 ? '' : 's' }}<template v-if="list.length > PER_PAGE">
              · page {{ page }} of {{ Math.ceil(list.length / PER_PAGE) }}</template>
          </p>
          <div class="grid grid-cols-2 gap-3 *:min-w-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            <ChannelCard
              v-for="c in pageItems"
              :key="c.id"
              :channel="c"
              :on-air="guideOf(c)"
            />
          </div>
          <UEmpty
            v-if="!list.length"
            icon="i-lucide-search-x"
            title="No channel found"
            description="Try another name, or clear the filters."
          />
          <div
            v-if="list.length > PER_PAGE"
            class="flex justify-center"
          >
            <UPagination
              v-model:page="page"
              :total="list.length"
              :items-per-page="PER_PAGE"
              show-edges
              :sibling-count="1"
            />
          </div>
        </template>
        <div
          v-else
          class="grid grid-cols-2 gap-3 *:min-w-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
        >
          <USkeleton
            v-for="i in 18"
            :key="i"
            class="aspect-[4/3]"
          />
        </div>

        <CountryDownloads :code="cc" />
      </UPageBody>
    </UContainer>

    <ChannelQuick
      v-model:open="panelOpen"
      :channel="selected"
      :country="name"
      :on-air="selected ? guideOf(selected) : undefined"
      :has-previous="selectedIndex > 0"
      :has-next="selectedIndex >= 0 && selectedIndex < list.length - 1"
      @step="step"
    />
  </div>
</template>
