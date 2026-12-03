<script setup lang="ts">
import type { ChannelAnswer } from '#shared/types'

// Page of a channel (or of one of its editions): logos, IDs, editions and TV guide.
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
const title = computed(() => answer.value.feed && !answer.value.feed.is_main
  ? `${ch.value.name} · ${answer.value.feed.name}`
  : ch.value.name)
const logo = computed(() => answer.value.feed
  ? darkLogo(ch.value, answer.value.feed.id) ?? cardLogo(ch.value)
  : cardLogo(ch.value))

useSeoMeta({
  title: () => title.value,
  description: () => `Logo, IDs${answer.value.guide ? ' and TV guide' : ''} of ${title.value} (${answer.value.country.name}).`,
  ogImage: () => logo.value?.url
})
</script>

<template>
  <div class="relative isolate">
    <div class="hero-glow -z-10 h-72 opacity-60" />
    <UContainer>
      <UPageHeader :ui="{ root: 'border-none pb-4' }">
        <template #headline>
          <UBreadcrumb
            :items="[
              { label: 'Countries', to: '/countries' },
              { label: answer.country.name, to: `/countries/${answer.country.code}` },
              { label: title }
            ]"
          />
        </template>
        <template #title>
          <span class="flex flex-wrap items-center gap-4">
            <span class="flex h-16 w-28 shrink-0 items-center justify-center rounded-lg bg-tile-dark p-2">
              <img
                v-if="logo"
                :src="logo.url"
                :alt="`${title} logo`"
                class="max-h-full max-w-full object-contain"
              >
              <UIcon
                v-else
                name="i-lucide-image-off"
                class="size-6 text-dimmed"
              />
            </span>
            {{ title }}
          </span>
        </template>
        <template #description>
          <span class="inline-flex items-center gap-2">
            <CountryFlag
              :code="answer.country.code"
              :name="answer.country.name"
            />
            {{ answer.country.name }}
            <template v-if="answer.feed">
              · edition <code class="font-mono">{{ answer.feed.id }}</code>
            </template>
          </span>
        </template>
      </UPageHeader>

      <UPageBody>
        <section v-if="answer.guide">
          <h2 class="mb-3 text-xl font-semibold text-highlighted">
            TV guide
          </h2>
          <ChannelGuide
            :id="id"
            :days="answer.guide.days"
            :source="answer.guide.source"
          />
          <p class="mt-2 text-sm text-muted">
            The whole guide of the country, as XMLTV or JSON:
            <ULink
              :to="`/countries/${answer.country.code}#downloads`"
              class="text-primary"
            >downloads</ULink>.
          </p>
        </section>
        <UAlert
          v-else
          icon="i-lucide-calendar-off"
          color="neutral"
          variant="subtle"
          title="No TV guide for this channel yet."
          description="The guides come from public sources; a channel gets one as soon as a source lists it."
        />

        <section>
          <h2 class="mb-3 text-xl font-semibold text-highlighted">
            Logos and IDs
          </h2>
          <ChannelPanel
            :channel="ch"
            page
          />
        </section>
      </UPageBody>
    </UContainer>
  </div>
</template>
