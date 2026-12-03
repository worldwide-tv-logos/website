import { queryCollectionNavigation } from '@nuxt/content/server'

// Navigation of the documentation (header, docs sidebar).
export default defineEventHandler(event => queryCollectionNavigation(event, 'docs'))
