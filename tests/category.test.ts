// Unit tests of the category names (node --test, Node 24 strips the types).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { categoryLabel, categoryNames } from '../shared/utils/category.ts'

const sports = { id: 'sports', labels: { en: 'Sports', fr: 'Sport', es: 'Deportes', pt: 'Desporto', 'pt-br': 'Esportes' } }

test('a country with one language gets its name', () => {
  assert.equal(categoryLabel(sports, ['es']), 'Deportes')
  assert.equal(categoryLabel(sports, ['pt-br']), 'Esportes')
})

test('a country with several languages gets the first one that has a name', () => {
  assert.equal(categoryLabel(sports, ['fr', 'es']), 'Sport')
  assert.equal(categoryLabel(sports, ['lb', 'fr']), 'Sport')     // no Luxembourgish name: French
  assert.equal(categoryLabel(sports, ['en', 'fr']), 'Sports')    // Canada: English first
})

test('no name in the country languages, or no languages: English', () => {
  assert.equal(categoryLabel(sports, ['ja']), 'Sports')
  assert.equal(categoryLabel(sports, []), 'Sports')
  assert.equal(categoryLabel(sports, undefined), 'Sports')
})

test('no English name either: the code', () => {
  assert.equal(categoryLabel({ id: 'adult', labels: {} }, ['fr']), 'adult')
})

test('every category keeps its order', () => {
  const names = categoryNames([sports, { id: 'news', description: '', labels: { en: 'News', fr: 'Information' } }]
    .map(c => ({ description: '', ...c })), ['fr'])
  assert.deepEqual(names, [{ id: 'sports', label: 'Sport' }, { id: 'news', label: 'Information' }])
})
