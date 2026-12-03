<script setup lang="ts">
import type { GuideIndex } from '#shared/types'

// Files of a country: its channels (database) and its TV guide for each day (epg, XMLTV and JSON).
const props = defineProps<{ code: string }>()
const { registryUrl } = useRuntimeConfig().public
const { data } = useFetch<Pick<GuideIndex, 'generated' | 'files' | 'countries'>>('/api/guides', { lazy: true })
const guide = computed(() => data.value?.countries[props.code])
const today = new Date().toISOString().slice(0, 10)

function file(template: string, date: string): string {
  return template.replace('{country}', props.code).replace('{date}', date)
}
function label(d: string): string {
  return d === today
    ? 'Today'
    : new Date(`${d}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })
}
</script>

<template>
  <section
    id="downloads"
    class="scroll-mt-24 space-y-4 rounded-xl border border-default bg-elevated/40 p-4"
  >
    <h2 class="text-lg font-semibold text-highlighted">
      Downloads
    </h2>
    <div class="flex flex-wrap items-center gap-2 text-sm">
      <span class="w-32 text-muted">Channels and logos</span>
      <UButton
        :to="`${registryUrl}/countries/${code}.json`"
        target="_blank"
        label="JSON"
        icon="i-lucide-braces"
        color="neutral"
        variant="outline"
        size="xs"
      />
      <UButton
        to="/docs/getting-started/api"
        label="Format"
        color="neutral"
        variant="link"
        size="xs"
      />
    </div>
    <div
      v-if="guide"
      class="space-y-2 text-sm"
    >
      <p class="text-muted">
        TV guide: {{ guide.channels }} channel{{ guide.channels === 1 ? '' : 's' }}, one file per day (UTC), updated
        every 6 hours.
        <ULink
          to="/docs/getting-started/tv-guides"
          class="text-primary"
        >Format</ULink>.
      </p>
      <div class="flex flex-wrap gap-2">
        <UFieldGroup
          v-for="d in guide.days"
          :key="d"
          size="xs"
        >
          <UBadge
            :label="label(d)"
            color="neutral"
            variant="subtle"
          />
          <UButton
            :to="file(data!.files.xmltv, d)"
            target="_blank"
            label="XMLTV"
            color="neutral"
            variant="outline"
          />
          <UButton
            :to="file(data!.files.json, d)"
            target="_blank"
            label="JSON"
            color="neutral"
            variant="outline"
          />
        </UFieldGroup>
      </div>
    </div>
    <p
      v-else-if="data"
      class="text-sm text-muted"
    >
      No TV guide for this country yet.
    </p>
  </section>
</template>
