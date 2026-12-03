<script setup lang="ts">
const { registryUrl, epgUrl } = useRuntimeConfig().public
const files = [
  { label: 'channels.json', to: `${registryUrl}/channels.json` },
  { label: 'logos.json', to: `${registryUrl}/logos.json` },
  { label: 'TV guides', to: `${epgUrl}/index.json` }
]
</script>

<template>
  <UFooter>
    <template #left>
      <p>
        Channels and IDs from
        <ULink
          to="https://github.com/iptv-org/database"
          target="_blank"
          class="text-primary"
        >iptv-org</ULink>.
        <ULink
          to="/status"
          class="text-primary"
        >Status</ULink>.
        JSON:
        <template v-for="(file, i) in files" :key="file.label">
          <ULink
            :to="file.to"
            external
            class="text-primary"
          >{{ file.label }}</ULink>{{ i < files.length - 1 ? ', ' : '.' }}
        </template>
      </p>
    </template>

    <template #right>
      <UButton
        icon="i-simple-icons-github"
        to="https://github.com/worldwide-tv-logos/database"
        target="_blank"
        color="neutral"
        variant="ghost"
        aria-label="GitHub"
      />
    </template>
  </UFooter>
</template>
