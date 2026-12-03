<script setup lang="ts">
import { useNow } from '@vueuse/core'
import type { OnAir } from '#shared/types'

// What is on a channel now (progress, end) and next. Times in the visitor's time zone: shown in the browser only.
const props = defineProps<{ onAir: OnAir }>()
const now = useNow({ interval: 30_000 })
const progress = computed(() => {
  const p = props.onAir.now
  if (!p?.stop) return undefined
  const start = Date.parse(p.start)
  const stop = Date.parse(p.stop)
  return Math.min(100, Math.max(0, 100 * (now.value.getTime() - start) / (stop - start)))
})
const left = computed(() => {
  const stop = props.onAir.now?.stop
  return stop ? Math.max(0, Math.round((Date.parse(stop) - now.value.getTime()) / 60_000)) : undefined
})
</script>

<template>
  <div class="space-y-2 rounded-lg border border-default bg-elevated/50 p-3">
    <div
      v-if="onAir.now"
      class="space-y-1.5"
    >
      <p class="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-error">
        <span class="size-1.5 animate-pulse rounded-full bg-error" />
        On now · {{ clock(onAir.now.start) }}
      </p>
      <p class="font-semibold text-highlighted">
        {{ onAir.now.title }}
      </p>
      <div
        v-if="progress !== undefined"
        class="flex items-center gap-3"
      >
        <UProgress
          :model-value="progress"
          size="xs"
          class="flex-1"
        />
        <span class="shrink-0 text-xs text-muted">{{ left }} min left</span>
      </div>
    </div>
    <p
      v-if="onAir.next"
      class="truncate text-sm text-muted"
    >
      Next · {{ clock(onAir.next.start) }} · <span class="text-default">{{ onAir.next.title }}</span>
    </p>
  </div>
</template>
