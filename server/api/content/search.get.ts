import { queryCollectionSearchSections } from '@nuxt/content/server'

// Sections of the documentation for the search (⌘K), read by the server and loaded when the search opens.
export default defineEventHandler(event => queryCollectionSearchSections(event, 'docs'))
