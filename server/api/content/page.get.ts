import { queryCollection, queryCollectionItemSurroundings } from '@nuxt/content/server'
import { z } from 'zod'

const query = z.object({
  collection: z.enum(['docs', 'home']).default('docs'),
  path: z.string().startsWith('/').max(200)
})

// A page of the documentation (or a piece of the home page) and, for the docs, the pages before and after it. Read by
// the server: the browser never loads the database engine of Nuxt Content (400 KB).
export default defineEventHandler(async (event) => {
  const { collection, path } = await getValidatedQuery(event, query.parse)
  const page = await queryCollection(event, collection).path(path).first()
  if (!page) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  const surround = collection === 'docs'
    ? await queryCollectionItemSurroundings(event, 'docs', path, { fields: ['description'] })
    : []
  return { page, surround }
})
