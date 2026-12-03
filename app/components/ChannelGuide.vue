<script setup lang="ts">
import type { Programme, ProgrammesAnswer } from '#shared/types'

// TV guide of a channel: one day at a time (days of the guide, UTC dates), what is on now and next, times in the
// time zone of the browser (loaded in the browser, which knows it).
const props = defineProps<{ id: string, days: string[], source: string }>()

const today = new Date().toISOString().slice(0, 10)
const day = ref(props.days.includes(today) ? today : props.days.find(d => d > today) ?? props.days.at(-1) ?? today)
const { data, status, error } = useFetch<ProgrammesAnswer>(() => `/api/channels/${props.id}/programmes`, {
  query: { date: day },
  server: false,
  lazy: true
})

const zone = ref('')
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone
  timer = setInterval(() => { now.value = Date.now() }, 60_000)
})
onBeforeUnmount(() => clearInterval(timer))

const dayItems = computed(() => props.days.map(d => ({
  value: d,
  label: d === today
    ? 'Today'
    : new Date(`${d}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })
})))

// images of the guides: some given in http, served in https too (a secure page loads no http image); one that fails
// is hidden
const broken = ref(new Set<string>())
function image(p: Programme): string | undefined {
  const url = p.icon?.replace(/^http:/, 'https:')
  return url && !broken.value.has(url) ? url : undefined
}

function time(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
function isOn(p: Programme): boolean {
  const start = Date.parse(p.start)
  return start <= now.value && (p.stop ? Date.parse(p.stop) > now.value : false)
}
const programmes = computed(() => data.value?.programmes ?? [])
const current = computed(() => programmes.value.findIndex(isOn))
const onNow = computed(() => current.value >= 0 ? programmes.value[current.value] : undefined)
const next = computed(() => current.value >= 0 ? programmes.value[current.value + 1] : undefined)
</script>

<template>
  <div class="space-y-4">
    <div class="overflow-x-auto pb-1">
      <UTabs
        v-model="day"
        :items="dayItems"
        :content="false"
        size="sm"
        class="w-max"
      />
    </div>

    <div
      v-if="onNow"
      class="grid gap-3 sm:grid-cols-2"
    >
      <UCard
        variant="subtle"
        :ui="{ body: 'flex gap-4' }"
      >
        <img
          v-if="image(onNow)"
          :src="image(onNow)"
          alt=""
          class="aspect-video w-32 shrink-0 rounded-md object-cover"
          @error="broken.add(image(onNow)!)"
        >
        <div class="min-w-0">
        <p class="text-xs font-medium uppercase text-primary">
          On now · {{ time(onNow.start) }}
        </p>
        <p class="font-semibold text-highlighted">
          {{ onNow.title }}
        </p>
        <p
          v-if="onNow.subtitle"
          class="text-sm text-muted"
        >
          {{ onNow.subtitle }}
        </p>
        </div>
      </UCard>
      <UCard
        v-if="next"
        variant="outline"
      >
        <p class="text-xs font-medium uppercase text-muted">
          Next · {{ time(next.start) }}
        </p>
        <p class="font-semibold text-highlighted">
          {{ next.title }}
        </p>
        <p
          v-if="next.subtitle"
          class="text-sm text-muted"
        >
          {{ next.subtitle }}
        </p>
      </UCard>
    </div>

    <UAlert
      v-if="error"
      color="warning"
      variant="subtle"
      title="The programmes of this day could not be loaded."
    />
    <div
      v-else-if="status === 'pending' || status === 'idle'"
      class="space-y-2"
    >
      <USkeleton
        v-for="i in 6"
        :key="i"
        class="h-12"
      />
    </div>
    <UEmpty
      v-else-if="!programmes.length"
      icon="i-lucide-calendar-x"
      title="No programmes on this day"
    />
    <ul
      v-else
      class="divide-y divide-default rounded-xl border border-default"
    >
      <li
        v-for="(p, i) in programmes"
        :key="`${p.start}-${i}`"
        class="flex gap-4 px-4 py-3"
        :class="i === current ? 'bg-primary/10' : ''"
      >
        <span class="w-24 shrink-0 font-mono text-sm text-muted">
          {{ time(p.start) }}<template v-if="p.stop"> – {{ time(p.stop) }}</template>
        </span>
        <img
          v-if="image(p)"
          :src="image(p)"
          alt=""
          loading="lazy"
          decoding="async"
          class="hidden aspect-video w-28 shrink-0 rounded-md bg-elevated object-cover sm:block"
          @error="broken.add(image(p)!)"
        >
        <div class="min-w-0 flex-1">
          <p class="font-medium text-highlighted">
            {{ p.title }}
            <span
              v-if="p.subtitle"
              class="font-normal text-muted"
            > · {{ p.subtitle }}</span>
          </p>
          <p
            v-if="p.desc"
            class="line-clamp-2 text-sm text-muted"
          >
            {{ p.desc }}
          </p>
          <div
            v-if="p.categories?.length"
            class="mt-1 flex flex-wrap gap-1"
          >
            <UBadge
              v-for="c in p.categories"
              :key="c"
              :label="c"
              color="neutral"
              variant="subtle"
              size="sm"
            />
          </div>
        </div>
      </li>
    </ul>
    <p class="text-xs text-dimmed">
      Times in your time zone<template v-if="zone"> ({{ zone }})</template>. Source: <code>{{ source }}</code>.
    </p>
  </div>
</template>
