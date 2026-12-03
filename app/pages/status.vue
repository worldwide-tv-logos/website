<script setup lang="ts">
// Freshness of the data: the registry and the last pass of the TV guides, source by source.
interface Status {
  registry: { countries: number, channels: number, logos: number }
  guides: {
    generated: string
    age_hours: number
    countries: number
    channels: number
    sources: { id: string, ok: boolean, provider: string, channels: number, mapped: number, chosen: number }[]
    failed: string[]
    disagreements: number
  }
}

useSeoMeta({ title: 'Status', description: 'Freshness of the channel registry and of the TV guides.' })
const { data, error } = await useFetch<Status>('/api/status')
const late = computed(() => (data.value?.guides.age_hours ?? 0) > 8)
const columns = [
  { accessorKey: 'id', header: 'Source' },
  { accessorKey: 'ok', header: 'State' },
  { accessorKey: 'channels', header: 'Channels' },
  { accessorKey: 'mapped', header: 'Mapped' },
  { accessorKey: 'chosen', header: 'Used' }
]
</script>

<template>
  <UContainer>
    <UPageHeader
      title="Status"
      description="The website reads the published files of the database and epg repositories; this page shows how fresh they are."
    />
    <UPageBody>
      <UAlert
        v-if="error || !data"
        color="error"
        variant="subtle"
        title="The status could not be read."
      />
      <template v-else>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <UPageCard
            title="Channels"
            :description="`${data.registry.channels.toLocaleString('en')} in ${data.registry.countries} countries`"
            icon="i-lucide-tv"
          />
          <UPageCard
            title="Logos"
            :description="data.registry.logos.toLocaleString('en')"
            icon="i-lucide-image"
          />
          <UPageCard
            title="TV guides"
            :description="`${data.guides.channels.toLocaleString('en')} channels in ${data.guides.countries} countries`"
            icon="i-lucide-calendar-clock"
          />
          <UPageCard
            title="Last guide update"
            :description="`${data.guides.age_hours} h ago (every 6 hours)`"
            :icon="late ? 'i-lucide-triangle-alert' : 'i-lucide-circle-check'"
            :ui="{ leadingIcon: late ? 'text-warning' : 'text-success' }"
          />
        </div>
        <UAlert
          v-if="data.guides.failed.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="`${data.guides.failed.length} source${data.guides.failed.length === 1 ? '' : 's'} failed at the last pass`"
          :description="data.guides.failed.join(', ')"
        />
        <UTable
          :data="data.guides.sources"
          :columns="columns"
        >
          <template #ok-cell="{ row }">
            <UBadge
              :label="row.original.ok ? 'ok' : 'failed'"
              :color="row.original.ok ? 'success' : 'error'"
              variant="subtle"
            />
          </template>
        </UTable>
      </template>
    </UPageBody>
  </UContainer>
</template>
