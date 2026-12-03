<script setup lang="ts">
import type { ContentNavigationItem, DocsCollectionItem } from '@nuxt/content'
import { findPageHeadline } from '@nuxt/content/utils'
import { withoutTrailingSlash } from 'ufo'

definePageMeta({
  layout: 'docs'
})

const route = useRoute()
const { toc } = useAppConfig()
const navigation = inject<Ref<ContentNavigationItem[]>>('navigation')
const routePath = computed(() => withoutTrailingSlash(route.path))

// read by the server: the browser never loads the database engine of Nuxt Content
const { data } = await useFetch<{ page: DocsCollectionItem, surround: ContentNavigationItem[] }>('/api/content/page', {
  query: { path: routePath }, key: `docs:${routePath.value}`
})
if (!data.value?.page) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}
const page = computed(() => data.value!.page)
// the pages before and after (the shape UContentSurround takes)
const surround = computed(() => data.value?.surround as never)

const title = page.value.seo?.title || page.value.title
const description = page.value.seo?.description || page.value.description

useSeoMeta({
  title,
  ogTitle: title,
  description,
  ogDescription: description
})

const headline = computed(() => findPageHeadline(navigation?.value, page.value?.path))

const links = computed(() => [
  ...(toc?.bottom?.edit
    ? [{
        icon: 'i-lucide-pencil',
        label: 'Edit this page',
        to: `${toc.bottom.edit}/${page.value?.stem}.${page.value?.extension}`,
        target: '_blank'
      }]
    : []),
  ...(toc?.bottom?.links || [])
])
</script>

<template>
  <UPage v-if="page">
    <UPageHeader
      :title="page.title"
      :description="page.description"
      :headline="headline"
    >
      <template #links>
        <UButton
          v-for="(link, index) in page.links"
          :key="index"
          v-bind="link"
        />
      </template>
    </UPageHeader>

    <UPageBody>
      <ContentRenderer
        v-if="page"
        :value="page"
      />

      <USeparator v-if="data?.surround?.length" />

      <UContentSurround :surround="surround" />
    </UPageBody>

    <template
      v-if="page?.body?.toc?.links?.length"
      #right
    >
      <UContentToc
        :title="toc?.title"
        :links="page.body?.toc?.links"
      >
        <template
          v-if="toc?.bottom"
          #bottom
        >
          <div class="hidden space-y-6 lg:block">
            <USeparator type="dashed" />
            <UPageLinks
              :title="toc.bottom.title"
              :links="links"
            />
          </div>
        </template>
      </UContentToc>
    </template>
  </UPage>
</template>
