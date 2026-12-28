import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { rawRows } from '../src/explorer'
import { csv } from '../src/report'
import { asOf, items } from '../src/dataset'

for (const table of ['items', 'history', 'receipts'] as const) {
  test(`the downloadable ${table} CSV is identical to the unfiltered browser export`, () => {
    const file = readFileSync(new URL(`../practice/data/${table}.csv`, import.meta.url), 'utf8')
    assert.equal(
      file === '\uFEFF' + csv(rawRows(table, '')),
      true,
      'Regenerate the kit from the current data',
    )
  })
}

test('the case studies use the same 13 recent weeks and receipts as the app', () => {
  const source = readFileSync(new URL('../public/practice-data.js', import.meta.url), 'utf8')
  const data = JSON.parse(source.split('window.ridgeline = ')[1])
  assert.equal(data.asOf, asOf)
  const ids = ['TM-100', 'LT-210', 'PK-320', 'HL-280', 'WS-580', 'NV-820', 'TB-780']
  const examples = ids.map((sku) => {
    const item = items.find((i) => i.sku === sku)!
    const history = item.history.slice(-13).map(({ start, cases }) => ({ start, cases }))
    return { ...item, history }
  })
  assert.deepEqual(data.records, examples)
})
