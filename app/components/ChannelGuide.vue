<script setup lang="ts">
import { useElementVisibility, useNow } from '@vueuse/core'
import { parseDate } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'
import type { CreditRole, Derived, Programme, ProgrammesAnswer } from '#shared/types'

// TV guide of a channel, one day at a time (UTC days of the guide, the day in the address: ?date=). Today opens on
// what is on now; the list is cut into night, morning, afternoon and evening; a programme opens its details. Times
// are in the visitor's time zone (the programmes are loaded in the browser, which knows it), or in the channel's own
// (`timezone`) when the visitor asks for it (?time=channel).
const props = defineProps<{ id: string, days: string[], source: string, derived?: Derived | null,
  timezone?: string | null }>()

const state = useQueryState()
const today = new Date().toISOString().slice(0, 10)
const fallback = props.days.includes(today) ? today : props.days.find(d => d > today) ?? props.days.at(-1) ?? today
const day = computed({
  get: () => props.days.includes(state.get('date')) ? state.get('date') : fallback,
  set: (d: string) => state.set({ date: d === fallback ? undefined : d })
})
const isToday = computed(() => day.value === today)

const { data, status, error } = useFetch<ProgrammesAnswer>(() => `/api/channels/${props.id}/programmes`, {
  query: { date: day },
  server: false,
  lazy: true
})

const now = useNow({ interval: 30_000 })
const zone = ref('')
onMounted(() => {
  zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone
})
// the channel's time, offered when its zone is not the visitor's
const otherZone = computed(() => !!zone.value && !!props.timezone && props.timezone !== zone.value)
const channelTime = computed({
  get: () => otherZone.value && state.get('time') === 'channel',
  set: (v: boolean) => state.set({ time: v ? 'channel' : undefined })
})
const shownZone = computed(() => channelTime.value ? props.timezone! : undefined)
/** Time of a programme in the zone shown (the visitor's, or the channel's). */
function at(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: shownZone.value })
}
function hourOf(iso: string): number {
  return Number(new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: shownZone.value })
    .format(new Date(iso)))
}

// --- days
function dayLabel(d: string): string {
  const diff = Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === -1) return 'Yesterday'
  if (diff === 1) return 'Tomorrow'
  return new Date(`${d}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
}
const dayStrip = useTemplateRef<HTMLElement>('dayStrip')
watch([day, dayStrip], () => nextTick(() => {
  const strip = dayStrip.value
  const active = strip?.querySelector<HTMLElement>('[data-active="true"]')
  if (strip && active) strip.scrollLeft = active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2
}), { immediate: true })
const calendarOpen = ref(false)
const calendarDay = computed({
  get: () => parseDate(day.value),
  set: (d: CalendarDate | undefined) => {
    if (d) day.value = d.toString()
    calendarOpen.value = false
  }
})
const firstDay = computed(() => parseDate(props.days[0] ?? today))
const lastDay = computed(() => parseDate(props.days.at(-1) ?? today))

// --- programmes
const programmes = computed(() => data.value?.programmes ?? [])
const end = (p: Programme) => p.stop ? Date.parse(p.stop) : Date.parse(p.start) + 30 * 60_000
const currentIndex = computed(() => isToday.value
  ? programmes.value.findIndex(p => Date.parse(p.start) <= now.value.getTime() && end(p) > now.value.getTime())
  : -1)
const current = computed(() => currentIndex.value >= 0 ? programmes.value[currentIndex.value] : undefined)
const next = computed(() => currentIndex.value >= 0 ? programmes.value[currentIndex.value + 1] : undefined)
const progress = computed(() => {
  const p = current.value
  return p ? Math.min(100, 100 * (now.value.getTime() - Date.parse(p.start)) / (end(p) - Date.parse(p.start))) : 0
})
const left = computed(() => current.value ? Math.max(0, Math.round((end(current.value) - now.value.getTime()) / 60_000)) : 0)

const PERIODS = [
  { label: 'Night', icon: 'i-lucide-moon', until: 6 },
  { label: 'Morning', icon: 'i-lucide-sunrise', until: 12 },
  { label: 'Afternoon', icon: 'i-lucide-sun', until: 18 },
  { label: 'Evening', icon: 'i-lucide-sunset', until: 24 }
]
// in the order of the programmes: a UTC day runs past midnight in many time zones, its last programmes start a new
// night section at the end
const sections = computed(() => {
  const out: { label: string, icon: string, items: { p: Programme, i: number }[] }[] = []
  programmes.value.forEach((p, i) => {
    const hour = hourOf(p.start)
    const period = PERIODS.find(s => hour < s.until)!
    if (out.at(-1)?.label !== period.label) out.push({ label: period.label, icon: period.icon, items: [] })
    out.at(-1)!.items.push({ p, i })
  })
  return out
})

// --- images: some given in http, served in https too; one that fails is hidden
const broken = ref(new Set<string>())
function image(p?: Programme): string | undefined {
  const url = p?.icon?.replace(/^http:/, 'https:')
  return url && !broken.value.has(url) ? url : undefined
}

// --- categories: a colour by kind
function tone(category: string): 'primary' | 'success' | 'info' | 'secondary' | 'warning' | 'neutral' {
  const c = fold(category)
  if (/film|movie|cinema|pelicula|kino/.test(c)) return 'primary'
  if (/sport|football|foot|rugby|tennis|basket|cyclisme|deporte/.test(c)) return 'success'
  if (/info|news|journal|meteo|weather|actualit|magazine/.test(c)) return 'info'
  if (/serie|series|feuilleton|telenovela/.test(c)) return 'secondary'
  if (/jeunesse|kids|enfant|anim|cartoon|children|dessin/.test(c)) return 'warning'
  return 'neutral'
}
// --- details of a programme: what the source gives, nothing when it gives nothing
const ROLES: [CreditRole, string][] = [['director', 'Director'], ['presenter', 'Presenter'],
  ['commentator', 'Commentary'], ['actor', 'Cast'], ['guest', 'Guests'], ['writer', 'Writer'],
  ['adapter', 'Adaptation'], ['producer', 'Producer'], ['composer', 'Music'], ['editor', 'Editor']]
const CAST_SHOWN = 8
const castOpen = ref(false)      // the whole cast shown (closed again with each programme)
function credits(p: Programme): { label: string, names: string[], more: number }[] {
  return ROLES.filter(([role]) => p.credits?.[role]?.length).map(([role, label]) => {
    const names = p.credits![role]!
    const cut = role === 'actor' && !castOpen.value && names.length > CAST_SHOWN + 1
    return { label, names: cut ? names.slice(0, CAST_SHOWN) : names, more: cut ? names.length - CAST_SHOWN : 0 }
  })
}
function flags(p: Programme): string[] {
  return [p.live && 'Live', p.premiere && 'Premiere', p.new && 'New', p.previously_shown && 'Rerun',
    p.approx && 'Approximate']
    .filter((f): f is string => !!f)
}
function facts(p: Programme): string[] {
  return [p.episode, p.date, p.countries?.join(', '), p.quality].filter((f): f is string => !!f)
}
function gallery(p: Programme): string[] {
  return (p.images ?? []).map(u => u.replace(/^http:/, 'https:')).filter(u => !broken.value.has(u))
}
function minutes(p: Programme): number {
  return Math.round((end(p) - Date.parse(p.start)) / 60_000)
}
function until(p: Programme): string {
  return at(new Date(end(p)).toISOString())
}

// --- open on now, and a button to come back to it
const currentRow = ref<HTMLElement>()
function setCurrentRow(i: number, el: unknown) {
  if (i === currentIndex.value && el) currentRow.value = el as HTMLElement
}
watch([day, currentIndex], () => {
  currentRow.value = undefined
})
const currentVisible = useElementVisibility(currentRow)
function toNow(smooth = true) {
  currentRow.value?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'center' })
}
let opened = false
watch(currentRow, (row) => {
  if (!opened && row) {
    opened = true
    nextTick(() => toNow(false))
  }
})

const selected = ref<Programme>()
// the details window (and its code) is loaded the first time a programme is opened
const detailUsed = ref(false)
watch(selected, (p) => {
  if (p) detailUsed.value = true
  castOpen.value = false
})
const detailOpen = computed({
  get: () => !!selected.value,
  set: (v: boolean) => {
    if (!v) selected.value = undefined
  }
})
</script>

<template>
  <div class="space-y-4">
    <!-- days -->
    <div class="flex items-center gap-2">
      <div
        ref="dayStrip"
        class="flex min-w-0 flex-1 gap-1 overflow-x-auto pb-1 [scrollbar-width:thin]"
      >
        <UButton
          v-for="d in days"
          :key="d"
          :label="dayLabel(d)"
          :data-active="d === day"
          size="sm"
          :color="d === day ? 'primary' : 'neutral'"
          :variant="d === day ? 'solid' : 'ghost'"
          class="shrink-0"
          @click="day = d"
        />
      </div>
      <UPopover v-model:open="calendarOpen">
        <UButton
          icon="i-lucide-calendar-days"
          color="neutral"
          variant="outline"
          size="sm"
          aria-label="Choose a day"
        />
        <template #content>
          <LazyUCalendar
            v-model="calendarDay"
            :min-value="firstDay"
            :max-value="lastDay"
            class="p-2"
          />
        </template>
      </UPopover>
    </div>

    <USwitch
      v-if="otherZone"
      v-model="channelTime"
      size="sm"
      :label="`Channel time (${timezone})`"
    />

    <UAlert
      v-if="error"
      color="warning"
      variant="subtle"
      icon="i-lucide-calendar-x"
      title="The programmes of this day could not be loaded."
    />
    <div
      v-else-if="status === 'pending' || status === 'idle'"
      class="space-y-3"
    >
      <USkeleton class="h-36" />
      <USkeleton
        v-for="i in 5"
        :key="i"
        class="h-14"
      />
    </div>
    <UEmpty
      v-else-if="!programmes.length"
      icon="i-lucide-calendar-x"
      title="No programmes on this day"
    />
    <template v-else>
      <!-- on now -->
      <div
        v-if="current"
        class="overflow-hidden rounded-xl border border-default bg-elevated/50 sm:flex"
      >
        <img
          v-if="image(current)"
          :src="image(current)"
          alt=""
          class="aspect-video w-full object-cover sm:w-64"
          @error="broken.add(image(current)!)"
        >
        <div class="min-w-0 flex-1 space-y-2 p-4">
          <p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-error">
            <span class="size-2 animate-pulse rounded-full bg-error" />
            On now · {{ at(current.start) }} – {{ until(current) }}
          </p>
          <p class="text-lg font-semibold text-highlighted">
            {{ current.title }}
            <span
              v-if="current.subtitle"
              class="font-normal text-muted"
            >· {{ current.subtitle }}</span>
          </p>
          <div class="flex items-center gap-3">
            <UProgress
              :model-value="progress"
              size="sm"
              class="flex-1"
            />
            <span class="shrink-0 text-sm text-muted">{{ left }} min left</span>
          </div>
          <p
            v-if="next"
            class="truncate text-sm text-muted"
          >
            Next · {{ at(next.start) }} · <span class="text-default">{{ next.title }}</span>
          </p>
        </div>
      </div>

      <!-- the day -->
      <section
        v-for="(s, k) in sections"
        :key="k"
      >
        <h3 class="sticky top-(--ui-header-height) z-10 -mx-1 flex items-center gap-2 bg-default/90 px-1 py-2 text-sm font-semibold text-muted backdrop-blur">
          <UIcon
            :name="s.icon"
            class="size-4"
          />
          {{ s.label }}
        </h3>
        <ul class="space-y-1">
          <li
            v-for="{ p, i } in s.items"
            :key="`${p.start}-${i}`"
            :ref="el => setCurrentRow(i, el)"
          >
            <button
              type="button"
              class="group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-elevated"
              :class="[
                i === currentIndex ? 'bg-primary/10 ring-1 ring-primary/40' : '',
                isToday && end(p) <= now.getTime() ? 'opacity-55' : ''
              ]"
              @click="selected = p"
            >
              <span class="w-14 shrink-0 font-mono text-sm tabular-nums text-muted">{{ at(p.start) }}</span>
              <img
                v-if="image(p)"
                :src="image(p)"
                alt=""
                loading="lazy"
                decoding="async"
                class="hidden aspect-video w-24 shrink-0 rounded-md bg-elevated object-cover sm:block"
                @error="broken.add(image(p)!)"
              >
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-2">
                  <span class="truncate font-medium text-highlighted">{{ p.title }}</span>
                  <UBadge
                    v-if="i === currentIndex"
                    label="On now"
                    color="error"
                    variant="solid"
                    size="sm"
                  />
                  <UBadge
                    v-for="f in flags(p).filter(f => f !== 'Rerun')"
                    :key="f"
                    :label="f"
                    color="neutral"
                    variant="outline"
                    size="sm"
                    class="hidden shrink-0 sm:inline-flex"
                  />
                </span>
                <span
                  v-if="p.subtitle || p.desc || p.episode"
                  class="block truncate text-sm text-muted"
                ><template v-if="p.episode">{{ p.episode }}<template v-if="p.subtitle || p.desc"> · </template></template>{{ p.subtitle || p.desc }}</span>
              </span>
              <UBadge
                v-if="p.categories?.length"
                :label="p.categories[0]"
                :color="tone(p.categories[0]!)"
                variant="subtle"
                size="sm"
                class="hidden shrink-0 md:inline-flex"
              />
              <UIcon
                name="i-lucide-chevron-right"
                class="size-4 shrink-0 text-dimmed opacity-0 transition group-hover:opacity-100"
              />
            </button>
          </li>
        </ul>
      </section>
      <p class="text-xs text-dimmed">
        <template v-if="channelTime">
          Times in the channel's time zone ({{ timezone }}).
        </template>
        <template v-else>
          Times in your time zone<template v-if="zone">
            ({{ zone }})
          </template>.
        </template>
        <template v-if="derived">
          Guide of <ULink
            :to="channelPage(derived.from)"
            class="text-primary"
          >{{ derived.name ?? derived.from }}</ULink><template v-if="derived.timeshift">
            shifted by {{ derived.timeshift }} h</template><template v-else-if="derived.kind === 'approx'">,
            approximate (regional programmes may differ)</template>.
        </template>
        <template v-else>
          Source: <code>{{ source }}</code>.
        </template>
      </p>
    </template>

    <!-- back to now -->
    <Transition
      enter-from-class="opacity-0 translate-y-2"
      leave-to-class="opacity-0 translate-y-2"
    >
      <UButton
        v-if="current && currentRow && !currentVisible"
        icon="i-lucide-locate-fixed"
        label="Now"
        class="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-20 shadow-lg transition"
        @click="toNow()"
      />
    </Transition>

    <!-- one programme -->
    <LazyUModal
      v-if="detailUsed"
      v-model:open="detailOpen"
      :title="selected?.title"
      :description="selected ? `${dayLabel(day)} · ${at(selected.start)} – ${until(selected)} · ${minutes(selected)} min` : undefined"
    >
      <template #body>
        <div
          v-if="selected"
          class="space-y-4"
        >
          <img
            v-if="image(selected)"
            :src="image(selected)"
            alt=""
            class="aspect-video w-full rounded-lg object-cover"
          >
          <p
            v-if="selected.subtitle"
            class="font-medium text-highlighted"
          >
            {{ selected.subtitle }}
          </p>
          <!-- episode, year, countries, quality; flags; age ratings -->
          <div
            v-if="facts(selected).length || flags(selected).length || selected.ratings?.length"
            class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted"
          >
            <span
              v-if="facts(selected).length"
            >{{ facts(selected).join(' · ') }}</span>
            <UBadge
              v-for="f in flags(selected)"
              :key="f"
              :label="f"
              :color="f === 'Live' ? 'error' : 'neutral'"
              variant="outline"
              size="sm"
            />
            <UBadge
              v-for="r in selected.ratings"
              :key="r.system + r.value"
              :label="r.value"
              :title="r.system"
              color="warning"
              variant="soft"
              size="sm"
            />
          </div>
          <p
            v-if="selected.desc"
            class="text-sm leading-relaxed text-default"
          >
            {{ selected.desc }}
          </p>
          <blockquote
            v-if="selected.review"
            class="border-l-2 border-default pl-3 text-sm italic text-muted"
          >
            {{ selected.review }}
          </blockquote>
          <!-- people -->
          <dl
            v-if="credits(selected).length"
            class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm"
          >
            <template
              v-for="c in credits(selected)"
              :key="c.label"
            >
              <dt class="text-muted">
                {{ c.label }}
              </dt>
              <dd class="min-w-0 text-default">
                {{ c.names.join(', ') }}<UButton
                  v-if="c.more"
                  :label="`+${c.more} more`"
                  variant="link"
                  size="xs"
                  class="ml-1 p-0 align-baseline"
                  @click="castOpen = true"
                />
              </dd>
            </template>
          </dl>
          <!-- marks (IMDb...) -->
          <p
            v-if="selected.star_ratings?.length"
            class="flex flex-wrap gap-3 text-sm text-muted"
          >
            <span
              v-for="s in selected.star_ratings"
              :key="s.system + s.value"
              class="inline-flex items-center gap-1"
            >
              <UIcon
                name="i-lucide-star"
                class="size-3.5 text-warning"
              />{{ s.value }}<span
                v-if="s.system"
                class="text-dimmed"
              >{{ s.system }}</span>
            </span>
          </p>
          <div
            v-if="selected.categories?.length || selected.keywords?.length"
            class="flex flex-wrap gap-1"
          >
            <UBadge
              v-for="c in selected.categories"
              :key="c"
              :label="c"
              :color="tone(c)"
              variant="subtle"
            />
            <UBadge
              v-for="k in selected.keywords"
              :key="'k' + k"
              :label="k"
              color="neutral"
              variant="outline"
            />
          </div>
          <!-- other images -->
          <div
            v-if="gallery(selected).length"
            class="flex gap-2 overflow-x-auto pb-1"
          >
            <img
              v-for="u in gallery(selected)"
              :key="u"
              :src="u"
              alt=""
              loading="lazy"
              class="h-24 shrink-0 rounded-md bg-elevated object-cover"
              @error="broken.add(u)"
            >
          </div>
        </div>
      </template>
    </LazyUModal>
  </div>
</template>
