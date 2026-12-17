<script setup lang="ts">
import type { ChannelAnswer } from '#shared/types'

// Page of a channel (or of one of its editions): a card with its logo, IDs and links next to its TV guide, then its
// logos and editions.
const route = useRoute()
const id = computed(() => String(route.params.id))
const { data, error } = await useFetch<ChannelAnswer>(() => `/api/channels/${id.value}`)
if (error.value || !data.value) {
  throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: error.value?.statusMessage ?? `No channel ${id.value}`,
    fatal: true
  })
}
const answer = computed(() => data.value!)
const ch = computed(() => answer.value.channel)
const feed = computed(() => answer.value.feed && !answer.value.feed.is_main ? answer.value.feed : null)
const title = computed(() => feed.value ? feed.value.name : ch.value.name)
const logo = computed(() => feed.value
  ? darkLogo(ch.value, feed.value.id) ?? cardLogo(ch.value)
  : cardLogo(ch.value))

useSeoMeta({
  title: () => title.value,
  description: () => `Logo, IDs${answer.value.guide ? ' and TV guide' : ''} of ${title.value} (${answer.value.country.name}).`,
  ogImage: () => logo.value?.url
})

// back to the country page as it was left (its page and filters are in its address)
const countryLink = ref(`/countries/${answer.value.country.code}`)
onMounted(() => {
  const back = window.history.state?.back
  if (typeof back === 'string' && back.startsWith(`/countries/${answer.value.country.code}`)) {
    countryLink.value = back.replace(/([?&])channel=[^&]*&?/, '$1').replace(/[?&]$/, '')
  }
})

const tab = ref('logos')
const tabs = computed(() => [
  { label: 'Logos', value: 'logos', icon: 'i-lucide-image' },
  ...(ch.value.feeds.length
    ? [{ label: `Editions (${ch.value.feeds.length})`, value: 'editions', icon: 'i-lucide-layers' }]
    : [])
])
const editionFilter = ref('')
const editions = computed(() => ch.value.feeds
  .filter(f => !(f.is_main && !mainLogo(ch.value, f.id)))
  .filter(f => !editionFilter.value || fold(f.name).includes(fold(editionFilter.value)) || f.id.includes(editionFilter.value)))
</script>

<template>
  <div class="relative isolate">
    <div class="hero-glow -z-10 h-72 opacity-60" />
    <UContainer class="py-6">
      <UBreadcrumb
        :items="[
          { label: 'Countries', to: '/countries' },
          { label: answer.country.name, to: countryLink },
          ...(feed ? [{ label: ch.name, to: channelPage(ch.id) }] : []),
          { label: title }
        ]"
        class="mb-6"
      />

      <div class="grid gap-8 lg:grid-cols-12">
        <!-- the channel -->
        <aside class="lg:col-span-4">
          <div class="space-y-4 rounded-xl border border-default bg-elevated/40 p-5 lg:sticky lg:top-[calc(var(--ui-header-height)+1.5rem)]">
            <div class="flex aspect-video items-center justify-center rounded-lg bg-tile-dark p-6">
              <img
                v-if="logo"
                :src="logo.url"
                :alt="`${title} logo`"
                class="max-h-full max-w-full object-contain"
              >
              <UIcon
                v-else
                name="i-lucide-image-off"
                class="size-8 text-dimmed"
              />
            </div>
            <div>
              <h1 class="text-2xl font-bold text-highlighted">
                {{ title }}
              </h1>
              <p class="mt-1 flex items-center gap-2 text-muted">
                <CountryFlag
                  :code="answer.country.code"
                  :name="answer.country.name"
                />
                {{ answer.country.name }}
                <template v-if="feed">
                  · {{ feed.timeshift ? 'timeshift of' : 'edition of' }} <ULink
                    :to="channelPage(ch.id)"
                    class="text-primary"
                  >{{ ch.name }}</ULink><template v-if="feed.timeshift">
                    ({{ feed.timeshift }} h later)</template>
                </template>
              </p>
            </div>
            <div class="flex items-center gap-2 rounded-lg bg-default px-3 py-2">
              <span class="text-xs text-muted">ID</span>
              <code class="flex-1 truncate font-mono text-sm text-highlighted">{{ id }}</code>
              <CopyButton :value="id" />
            </div>
            <div class="flex flex-wrap gap-1.5">
              <UBadge
                v-if="answer.category"
                :label="answer.category.label"
                icon="i-lucide-tag"
                color="neutral"
                variant="subtle"
              />
              <UBadge
                v-if="answer.timezone"
                :label="answer.timezone"
                icon="i-lucide-globe-2"
                color="neutral"
                variant="outline"
              />
              <UBadge
                v-if="ch.launched"
                :label="`Since ${ch.launched.slice(0, 4)}`"
                color="neutral"
                variant="outline"
              />
              <UBadge
                v-if="ch.closed"
                :label="`Closed ${ch.closed}`"
                color="error"
                variant="subtle"
              />
            </div>
            <p
              v-if="ch.alt_names?.length"
              class="text-sm text-muted"
            >
              Also known as {{ ch.alt_names.join(', ') }}
            </p>
            <p
              v-if="ch.replaced_by"
              class="text-sm"
            >
              Replaced by <ULink
                :to="channelPage(ch.replaced_by)"
                class="font-mono text-primary"
              >{{ ch.replaced_by }}</ULink>
            </p>
            <div class="flex flex-wrap gap-2">
              <UButton
                v-if="ch.website"
                :to="ch.website"
                target="_blank"
                rel="noopener nofollow"
                icon="i-lucide-external-link"
                label="Website"
                color="neutral"
                variant="outline"
                size="sm"
              />
              <UButton
                v-if="ch.iptv"
                :to="`https://iptv-org.github.io/?q=${encodeURIComponent(ch.iptv ?? '')}`"
                target="_blank"
                icon="i-lucide-tv"
                label="iptv-org"
                color="neutral"
                variant="outline"
                size="sm"
              />
              <UButton
                :to="mainLogo(ch, feed?.id ?? null) ? forms.edit(ch.id, feed?.id) : forms.add(ch.id, feed?.id)"
                target="_blank"
                :icon="mainLogo(ch, feed?.id ?? null) ? 'i-lucide-replace' : 'i-lucide-image-plus'"
                :label="mainLogo(ch, feed?.id ?? null) ? 'Replace logo' : 'Add logo'"
                color="neutral"
                variant="outline"
                size="sm"
              />
            </div>
          </div>
        </aside>

        <!-- its guide, logos and editions -->
        <div class="min-w-0 space-y-10 lg:col-span-8">
          <section>
            <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 class="text-xl font-semibold text-highlighted">
                TV guide
              </h2>
              <ULink
                v-if="answer.guide"
                :to="`/countries/${answer.country.code}#downloads`"
                class="text-sm text-primary"
              >
                XMLTV and JSON of {{ answer.country.name }}
              </ULink>
            </div>
            <ChannelGuide
              v-if="answer.guide"
              :id="id"
              :days="answer.guide.days"
              :source="answer.guide.source"
              :derived="answer.guide.derived"
              :timezone="answer.timezone"
            />
            <UAlert
              v-else
              icon="i-lucide-calendar-off"
              color="neutral"
              variant="subtle"
              title="No TV guide for this channel yet."
              description="The guides come from public sources; a channel gets one as soon as a source lists it."
            />
          </section>

          <section>
            <UTabs
              v-if="tabs.length > 1"
              v-model="tab"
              :items="tabs"
              :content="false"
              class="mb-4 w-full"
            />
            <h2
              v-else
              class="mb-4 text-xl font-semibold text-highlighted"
            >
              Logos
            </h2>
            <LogoTiles
              v-if="tab === 'logos'"
              :channel="ch"
              :feed="feed?.id ?? null"
            />
            <div
              v-else
              class="space-y-2"
            >
              <UInput
                v-if="ch.feeds.length > 8"
                v-model="editionFilter"
                icon="i-lucide-search"
                placeholder="Find an edition"
                class="w-full"
              />
              <p class="text-sm text-muted">
                Regional or local versions of the channel, each with its own ID. An edition without its own logo uses
                the channel logo.
              </p>
              <EditionRow
                v-for="f in editions"
                :key="f.id"
                :channel="ch"
                :feed="f"
              />
            </div>
          </section>
        </div>
      </div>
    </UContainer>
  </div>
</template>
