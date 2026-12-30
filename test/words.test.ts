import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { groupLabel, noResult } from '../src/trust.ts'

const areas = JSON.parse(readFileSync(new URL('../src/areas.json', import.meta.url), 'utf8')) as Record<string, string>

test('a group is named in words, and an area with its official code', () => {
  const said = ([['area', 'E14001063'], ['area', 'W92000004'], ['area', 'X1'], ['age', '30-34'], ['ethnicity', 'white-and-black-caribbean'], ['ethnicity', 'gypsy-or-irish-traveller'], ['sex', 'female']] as const).map(([f, v]) => groupLabel(f, v, areas))
  assert.deepEqual(said, ['Aldershot (E14001063)', 'Wales (W92000004)', 'X1', '30-34', 'White and Black Caribbean', 'Gypsy or Irish traveller', 'Female'])
})

test('every constituency, region and nation has a name', () => {
  assert.equal(Object.keys(areas).length, 650 + 9 + 4)
  assert.ok(Object.entries(areas).every(([code, name]) => /^[ENSW]\d{8}$/.test(code) && name.trim().length > 2))
})

test('each reason for no result has its own words, and one not known claims nothing', () => {
  assert.equal(new Set(['below-k', 'flood', 'other'].map(noResult)).size, 3)
  assert.equal(noResult(undefined), 'This vote closed with no result.')
})
