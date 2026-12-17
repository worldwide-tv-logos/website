<script setup lang="ts">
import { onKeyStroke, useMediaQuery } from '@vueuse/core'
import type { Channel } from '~/composables/useCatalog'
import type { OnAir } from '#shared/types'

// Quick view of a channel from its country page: what is on now, logos, editions, details, and the way to its full
// page. A side panel on a computer, a drawer from the bottom on a phone; ← and → (or the arrows) go to the previous or
// next channel of the list.
const props = defineProps<{
  channel?: Channel
  country: string
  /** its category, named in the country's language */
  category?: string
  onAir?: OnAir
  hasPrevious: boolean
  hasNext: boolean
}>()
const emit = defineEmits<{ step: [by: number] }>()
const open = defineModel<boolean>('open', { required: true })

const wide = useMediaQuery('(min-width: 768px)')
const Slideover = resolveComponent('USlideover')
const Drawer = resolveComponent('UDrawer')
const tab = ref('logos')
const filter = ref('')
watch(() => props.channel?.id, () => {
  filter.value = ''
})

const ch = computed(() => props.channel)
const logo = computed(() => ch.value ? cardLogo(ch.value) : undefined)
// the main edition uses the channel logo: listed only when it has a logo of its own
const editions = computed(() => (ch.value?.feeds ?? [])
  .filter(f => !(f.is_main && ch.value && !mainLogo(ch.value, f.id)))
  .filter(f => !filter.value || fold(f.name).includes(fold(filter.value)) || f.id.includes(filter.value)))
const tabs = computed(() => [
  { label: 'Logos', value: 'logos', icon: 'i-lucide-image' },
  ...(ch.value?.feeds.length
    ? [{ label: `Editions (${ch.value.feeds.length})`, value: 'editions', icon: 'i-lucide-layers' }]
    : []),
  { label: 'Details', value: 'details', icon: 'i-lucide-info' }
])
watch(tabs, (t) => {
  if (!t.some(x => x.value === tab.value)) tab.value = 'logos'
})

onKeyStroke(['ArrowLeft', 'ArrowRight'], (e) => {
  if (!open.value || (e.target as HTMLElement)?.closest('input, textarea')) return
  if (e.key === 'ArrowLeft' && props.hasPrevious) emit('step', -1)
  if (e.key === 'ArrowRight' && props.hasNext) emit('step', 1)
})
</script>

<template>
  <ClientOnly>
    <component
      :is="wide ? Slideover : Drawer"
      v-model:open="open"
      :title="ch?.name ?? ''"
      :description="country"
      :ui="wide ? { content: 'max-w-xl' } : { content: 'max-h-[88vh]', header: 'min-w-0', body: 'min-w-0' }"
    >
      <template #header>
        <div
          v-if="ch"
          class="flex w-full items-center gap-4"
        >
          <span class="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-tile-dark p-1.5 md:h-16 md:w-28 md:p-2">
            <img
              v-if="logo"
              :src="logo.url"
              :alt="`${ch.name} logo`"
              class="max-h-full max-w-full object-contain"
            >
            <UIcon
              v-else
              name="i-lucide-image-off"
              class="size-6 text-dimmed"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-highlighted md:text-lg">
              {{ ch.name }}
            </p>
            <p class="text-sm text-muted">
              {{ country }}
            </p>
            <p class="flex items-center gap-1 text-muted">
              <code class="truncate font-mono text-xs">{{ ch.id }}</code>
              <CopyButton :value="ch.id" />
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-0.5">
            <UTooltip
              v-if="wide"
              text="Previous channel"
              :kbds="['arrowleft']"
            >
              <UButton
                icon="i-lucide-chevron-left"
                color="neutral"
                variant="ghost"
                aria-label="Previous channel"
                :disabled="!hasPrevious"
                @click="emit('step', -1)"
              />
            </UTooltip>
            <UTooltip
              v-if="wide"
              text="Next channel"
              :kbds="['arrowright']"
            >
              <UButton
                icon="i-lucide-chevron-right"
                color="neutral"
                variant="ghost"
                aria-label="Next channel"
                :disabled="!hasNext"
                @click="emit('step', 1)"
              />
            </UTooltip>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              aria-label="Close"
              @click="open = false"
            />
          </div>
        </div>
      </template>

      <template #body>
        <div
          v-if="ch"
          class="space-y-5"
        >
          <OnAirNow
            v-if="onAir?.now || onAir?.next"
            :on-air="onAir"
          />

          <UTabs
            v-if="tabs.length > 1"
            v-model="tab"
            :items="tabs"
            :content="false"
            size="sm"
            class="w-full"
          />

          <LogoTiles
            v-if="tab === 'logos'"
            :channel="ch"
          />

          <div
            v-else-if="tab === 'editions'"
            class="space-y-2"
          >
            <UInput
              v-if="ch.feeds.length > 8"
              v-model="filter"
              icon="i-lucide-search"
              placeholder="Find an edition"
              class="w-full"
            />
            <EditionRow
              v-for="f in editions"
              :key="f.id"
              :channel="ch"
              :feed="f"
            />
            <p
              v-if="!editions.length"
              class="text-sm text-muted"
            >
              No edition found.
            </p>
          </div>

          <dl
            v-else
            class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm"
          >
            <template v-if="category">
              <dt class="text-muted">
                Category
              </dt>
              <dd>
                <UBadge
                  :label="category"
                  color="neutral"
                  variant="subtle"
                />
              </dd>
            </template>
            <template v-if="ch.timezone">
              <dt class="text-muted">
                Time zone
              </dt>
              <dd>{{ ch.timezone }}</dd>
            </template>
            <template v-if="ch.alt_names?.length">
              <dt class="text-muted">
                Also known as
              </dt>
              <dd>{{ ch.alt_names.join(', ') }}</dd>
            </template>
            <template v-if="ch.network">
              <dt class="text-muted">
                Network
              </dt>
              <dd>{{ ch.network }}</dd>
            </template>
            <template v-if="ch.launched">
              <dt class="text-muted">
                Launched
              </dt>
              <dd>{{ ch.launched }}</dd>
            </template>
            <template v-if="ch.closed">
              <dt class="text-muted">
                Closed
              </dt>
              <dd class="text-error">
                {{ ch.closed }}
              </dd>
            </template>
            <template v-if="ch.iptv">
              <dt class="text-muted">
                iptv-org ID
              </dt>
              <dd class="font-mono">
                {{ ch.iptv }}
              </dd>
            </template>
            <template v-if="ch.website">
              <dt class="text-muted">
                Website
              </dt>
              <dd class="truncate">
                <ULink
                  :to="ch.website"
                  target="_blank"
                  rel="noopener nofollow"
                  class="text-primary"
                >
                  {{ ch.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }}
                </ULink>
              </dd>
            </template>
          </dl>
        </div>
        <USkeleton
          v-else
          class="h-64"
        />
      </template>

      <template #footer>
        <div
          v-if="ch"
          class="flex w-full gap-2"
        >
          <UButton
            v-if="!wide"
            icon="i-lucide-chevron-left"
            color="neutral"
            variant="outline"
            aria-label="Previous channel"
            :disabled="!hasPrevious"
            @click="emit('step', -1)"
          />
          <UButton
            :to="channelPage(ch.id)"
            icon="i-lucide-tv-minimal-play"
            :label="onAir ? 'TV guide and full page' : 'Full page'"
            class="flex-1 justify-center"
          />
          <UButton
            v-if="!wide"
            icon="i-lucide-chevron-right"
            color="neutral"
            variant="outline"
            aria-label="Next channel"
            :disabled="!hasNext"
            @click="emit('step', 1)"
          />
        </div>
      </template>
    </component>
  </ClientOnly>
</template>
