<script setup lang="ts">
import type { GuideIndex } from '#shared/types'

// Files of a country: its channels (database) and its TV guide of a chosen day (epg, XMLTV and JSON).
const props = defineProps<{ code: string }>()
const { registryUrl } = useRuntimeConfig().public
const { data } = useFetch<Pick<GuideIndex, 'generated' | 'files' | 'countries'>>('/api/guides', { lazy: true })
const guide = computed(() => data.value?.countries[props.code])
const today = new Date().toISOString().slice(0, 10)

const chosen = ref<string>()
const day = computed({
  get: () => chosen.value ?? (guide.value?.days.includes(today) ? today : guide.value?.days.at(-1)),
  set: (d: string | undefined) => {
    chosen.value = d
  }
})
const dayItems = computed(() => (guide.value?.days ?? []).map(d => ({
  value: d,
  label: d === today
    ? `Today (${d})`
    : new Date(`${d}T12:00:00Z`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })
})))
function file(template: string): string {
  return template.replace('{country}', props.code).replace('{date}', day.value ?? today)
}
</script>

<template>
  <section
    id="downloads"
    class="scroll-mt-24 rounded-xl border border-default bg-elevated/40 p-4 sm:p-5"
  >
    <h2 class="mb-4 text-lg font-semibold text-highlighted">
      Downloads
    </h2>
    <div class="grid gap-6 md:grid-cols-2">
      <div class="space-y-2">
        <p class="font-medium text-highlighted">
          Channels and logos
        </p>
        <p class="text-sm text-muted">
          Every channel of the country with its IDs, editions and logo addresses.
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton
            :to="`${registryUrl}/countries/${code}.json`"
            target="_blank"
            label="JSON"
            icon="i-lucide-download"
            color="neutral"
            variant="outline"
            size="sm"
          />
          <UButton
            to="/docs/getting-started/api"
            label="Format"
            color="neutral"
            variant="link"
            size="sm"
          />
        </div>
      </div>
      <div class="space-y-2">
        <p class="font-medium text-highlighted">
          TV guide
        </p>
        <template v-if="guide && data">
          <p class="text-sm text-muted">
            {{ guide.channels }} channel{{ guide.channels === 1 ? '' : 's' }}, one file per day (UTC), updated every 6
            hours.
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <USelect
              v-model="day"
              :items="dayItems"
              icon="i-lucide-calendar"
              size="sm"
              class="w-56"
            />
            <UButton
              :to="file(data.files.xmltv)"
              target="_blank"
              label="XMLTV"
              icon="i-lucide-download"
              color="neutral"
              variant="outline"
              size="sm"
            />
            <UButton
              :to="file(data.files.json)"
              target="_blank"
              label="JSON"
              icon="i-lucide-download"
              color="neutral"
              variant="outline"
              size="sm"
            />
            <UButton
              to="/docs/getting-started/tv-guides"
              label="Format"
              color="neutral"
              variant="link"
              size="sm"
            />
          </div>
        </template>
        <p
          v-else-if="data"
          class="text-sm text-muted"
        >
          No TV guide for this country yet.
        </p>
        <USkeleton
          v-else
          class="h-16"
        />
      </div>
    </div>
  </section>
</template>
