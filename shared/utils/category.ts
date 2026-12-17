// Names of the channel categories (database categories.json) in the language of a country. Auto-imported by Nuxt in
// the app and the server; no import here, so that `node --test` runs it as it is.

/** One category of categories.json: its code, description and its name per language (ISO 639-1, `pt-br`). */
export interface CategoryRecord {
  id: string
  description: string
  labels: Record<string, string>
}

/** A category as the pages show it: its code and its name in the country's language. */
export interface CategoryName {
  id: string
  label: string
}

/** The name of a category for a country: the first of the country's languages that has one, else English, else the
 *  code (database's rule, README of database). */
export function categoryLabel(category: Pick<CategoryRecord, 'id' | 'labels'>, languages?: readonly string[] | null): string {
  for (const lang of languages ?? []) {
    const label = category.labels[lang]
    if (label) return label
  }
  return category.labels.en || category.id
}

/** Every category, in display order, named for a country. */
export function categoryNames(categories: readonly CategoryRecord[], languages?: readonly string[] | null): CategoryName[] {
  return categories.map(c => ({ id: c.id, label: categoryLabel(c, languages) }))
}
