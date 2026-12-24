import assert from 'node:assert/strict'
import test from 'node:test'
import { asOf } from '../src/dataset'
import { dateAt, plan } from '../src/model'
import { loadPreferences, persist, type Preferences } from '../src/preferences'
import { draftGap, draftRows, orderLines } from '../src/purchasing'
import { csv, evaluateReceipt, report, type Row } from '../src/report'
import { keyOf, resolve, validRule } from '../src/rules'
import type { Receipt } from '../src/types'
import { defaultFilters, matching, watchCSV } from '../src/watch'

const rows = report({}, 8)

function row(sku: string) {
  const match = rows.find((r) => r.item.sku === sku)
  assert.ok(match, 'Missing lesson SKU ' + sku)
  return match
}

test('each planning field inherits independently across all five scopes', () => {
  const mug = row('TM-100').item
  const book = {
    [keyOf('all')]: { lead: 1, base: 0.5, buffer: 50, interval: 6 },
    [keyOf('category', mug.category)]: { lead: 2, buffer: 20, interval: 4 },
    [keyOf('group', mug.group)]: { lead: 3, buffer: 0 },
    [keyOf('vendor', mug.vendor)]: { lead: 4 },
    [keyOf('sku', mug.sku)]: { lead: 5 },
  }
  assert.deepEqual(resolve(mug, book), { lead: 5, source: 'Domestic', base: 0.5, buffer: 0, interval: 4 })
  assert.equal(resolve(row('TM-110').item, book).lead, 4)
  assert.equal(resolve({ ...mug, sku: 'B', vendor: 'Other' }, book).lead, 3)
  assert.equal(resolve({ ...mug, sku: 'B', vendor: 'Other', group: 'Other' }, book).lead, 2)
  assert.equal(resolve(row('LT-210').item, book).lead, 1)
})

test('the resolved source sets a default lead, while an explicit lead wins', () => {
  const mug = row('TM-100').item
  const key = keyOf('sku', mug.sku)
  assert.deepEqual(resolve(mug, { [key]: { source: 'Imported' } }), {
    lead: 8,
    source: 'Imported',
    base: 1,
    buffer: 10,
    interval: 8,
  })
  assert.deepEqual(resolve(mug, { [key]: { source: 'Imported' }, 'all:': { lead: 0 } }), {
    lead: 0,
    source: 'Imported',
    base: 1,
    buffer: 10,
    interval: 1,
  })
})

test('saved assumptions require known fields, valid sources and finite in-range numbers', () => {
  assert.ok(validRule({}))
  assert.ok(validRule({ source: 'Domestic', lead: 0, base: 0, buffer: 0, interval: 0.01 }))
  assert.ok(validRule({ source: 'Imported', lead: 104, base: 12, buffer: 100, interval: 104 }))
  assert.ok(validRule({ lead: 10 / 7, buffer: 2.5 }))
  for (const invalid of [
    null,
    [],
    'Imported',
    { source: 'Unknown' },
    { unknown: true },
    { constructor: 1 },
    { lead: '2' },
    { lead: null },
    { lead: -1 },
    { lead: 105 },
    { interval: 0 },
    { interval: 105 },
    { base: 13 },
    { buffer: -1 },
    { buffer: 101 },
    { lead: NaN },
    { lead: 1, interval: Infinity },
  ])
    assert.equal(validRule(invalid), false)
})

test('restoring a browser session checks rule keys and values before applying it', () => {
  // Use isolated memory so the test works in Node and leaves the browser alone.
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  let stored: string | null = null
  const storage = {
    getItem: () => stored,
    setItem(_key: string, value: string) {
      stored = value
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  try {
    const initial = { book: {}, draft: {}, saved: [], done: [] }
    assert.deepEqual(loadPreferences(), initial)
    const valid: Preferences = {
      book: { 'sku:TM-100': { lead: 1.5 }, 'all:': { buffer: 30 } },
      draft: { 'TM-100': { quantity: 12, eta: dateAt(asOf, 15) } },
      saved: ['TM-100'],
      done: [0],
    }
    assert.ok(persist(valid))
    assert.deepEqual(loadPreferences(), valid)
    for (const invalid of [
      { book: [] },
      { draft: [] },
      { draft: { 'TM-100': { quantity: 1, eta: '2026-06-31' } } },
      { book: { 'sku:UNKNOWN': { lead: 2 } } },
      { book: { 'sku:TM-100': { lead: '2' } } },
      { book: { 'all:': { interval: 0 } } },
      { draft: { 'TM-100': { quantity: -1, eta: asOf } } },
    ]) {
      stored = JSON.stringify({ ...valid, ...invalid })
      assert.deepEqual(loadPreferences(), initial)
    }
    stored = 'broken JSON'
    assert.deepEqual(loadPreferences(), initial)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('watchlist combines search, saved items, timing risk and the effective source', () => {
  const adjusted = report({ 'sku:TM-100': { source: 'Imported' } }, 8)
  const filters = {
    ...defaultFilters,
    category: 'Camp kitchen',
    vendor: 'Dapple Creek',
    source: 'Imported',
    status: 'Low',
    query: '  tRaIl MUg ',
    saved: true,
    early: true,
  }
  const saved = ['TM-100', 'LT-210']
  assert.deepEqual(
    matching(adjusted, filters, saved).map((r) => r.item.sku),
    ['TM-100'],
  )
  assert.deepEqual(matching(rows, filters, saved), [])
  assert.deepEqual(matching(adjusted, filters, []), [])
  assert.deepEqual(matching(adjusted, { ...filters, vendor: 'Other' }, saved), [])
  assert.equal(row('TM-100').item.source, 'Domestic')
})

test('both sort directions put unknowns last without reordering the source', () => {
  const original = [row('TN-440'), row('TM-100'), row('PK-320')]
  const sorted = (ascending: boolean) =>
    matching(original, { ...defaultFilters, sort: 'available', ascending }, []).map((r) => r.available)
  assert.deepEqual(sorted(true), [62, 135, null])
  assert.deepEqual(sorted(false), [135, 62, null])
  assert.equal(original[0].available, null)
})

test('CSV distinguishes blank from zero and keeps signed numbers, quotes and embedded lines', () => {
  const text = csv([
    [null, 0, -1.25, '12, "large"', 'A\nB'],
    ['=1+2', ' +2', '@A', '-1'],
  ])
  assert.equal(text, `,0,-1.25,"12, ""large""","A\nB"\r\n"'=1+2","' +2","'@A","'-1"`)
})

test('watchlist export rounds case columns only and retains missing data and filtered order', () => {
  const pack = row('PK-320')
  const [header, first, second, third] = watchCSV([pack, row('TN-440'), row('TM-130')], 8)
  const value = (line: typeof first, key: string) => line[header.indexOf(key)]
  assert.equal(value(first, 'sku'), 'PK-320')
  assert.equal(value(first, 'weekly_pace'), 13)
  assert.equal(value(first, 'safety'), 39)
  assert.equal(value(first, 'next_po_cases'), 27)
  assert.equal(value(first, 'first_gap_with_po'), dateAt(asOf, 14))
  assert.equal(value(first, 'on_hand_value_usd'), 72 * 120)
  assert.equal(pack.forecast.pace, 12.5)
  assert.equal(pack.safety, 38.75)
  assert.equal(value(second, 'on_hand_value_usd'), null)
  assert.equal(value(second, 'available'), null)
  assert.equal(value(second, 'next_po_cases'), null)
  assert.equal(value(third, 'committed'), null)
  assert.equal(value(third, 'available'), null)
  assert.ok(Number(value(third, 'on_hand_value_usd')) > 0)
})

// The Daypack starts with 62 available, sells 12.5 per week and needs 38.75.
// Use a one-week chart so every later ETA tests the extended projection.
function delivery(id: string, days: number | null, cases: number): Receipt {
  return { id, eta: days === null ? null : dateAt(asOf, days), cases }
}

function scenario(receipts: Receipt[]): Row {
  const source = row('PK-320')
  const item = { ...source.item, receipts }
  return { item, rules: source.rules, ...plan(item, asOf, source.rules, 1) }
}

test('an ETA check counts other same-day receipts and finds just the current dip', () => {
  const first = delivery('first', 15, 10)
  const second = delivery('second', 21, 2)
  const third = delivery('third', 21, 3)
  const r = scenario([first, second, third])
  assert.equal(r.breach, null)
  assert.equal(evaluateReceipt(r, first).late, 14)
  assert.deepEqual(evaluateReceipt(r, second), {
    label: 'Late for safety',
    before: 37.5,
    after: 39.5,
    gap: 0,
    late: 19,
  })
  assert.equal(evaluateReceipt(r, third).before, 36.5)
})

test('a fractional shortage takes priority over lateness, equality is safe', () => {
  const short = delivery('short', 14, 1)
  assert.deepEqual(evaluateReceipt(scenario([short]), short), {
    label: 'Short at ETA',
    before: 37,
    after: 38,
    gap: 0.75,
    late: null,
  })
  const exact = delivery('exact', 14, 1.75)
  assert.equal(evaluateReceipt(scenario([exact]), exact).label, 'On track')
  const late = delivery('late', 21, 1)
  assert.deepEqual(evaluateReceipt(scenario([late]), late), {
    label: 'Short at ETA',
    before: 24.5,
    after: 25.5,
    gap: 13.25,
    late: 14,
  })
})

test('PO attention filter keeps unknown, overdue and undated lines without invented balances', () => {
  const receipts = [delivery('C', 14, 2), delivery('A', null, 5), delivery('B', -1, 3)]
  const sample = scenario(receipts)
  const all = orderLines([sample], '  pk-320 ', false)
  assert.deepEqual(
    all.map((line) => line.label),
    ['No ETA', 'Overdue', 'On track'],
  )
  const flagged = orderLines([sample], 'balsam', true)
  assert.deepEqual(
    flagged.map((line) => line.receipt.id),
    ['A', 'B'],
  )
  assert.ok(flagged.every((line) => line.before === null && line.after === null && line.gap === null))
  const missing = delivery('D', 3, 60)
  assert.equal(evaluateReceipt(row('TN-440'), missing).label, 'Review')
})

test('draft costs use the entered cases and do not change suggestions or receipts', () => {
  const pack = row('PK-320')
  const lines = draftRows(rows, {
    'TM-100': { quantity: 3, eta: '2026-04-19' },
    'PK-320': { quantity: 5, eta: '2026-04-20' },
  })
  assert.deepEqual(
    lines.map((l) => [l.row.item.sku, l.total]),
    [
      ['PK-320', 600],
      ['TM-100', 144],
    ],
  )
  assert.equal(pack.regular.quantity, 27)
  assert.deepEqual(pack.item.receipts, [])
})

test('draft warnings look up to the requested ETA, even past the regular order window', () => {
  const short = scenario([])
  assert.equal(short.breach, null)
  assert.equal(draftGap(short, dateAt(asOf, 14)), null)
  assert.equal(draftGap(short, dateAt(asOf, 21)), 14)

  const extra = scenario([delivery('today', 0, 100)])
  assert.equal(extra.path.at(-1)?.day, 28)
  assert.equal(draftGap(extra, dateAt(asOf, 70)), null)
  assert.equal(draftGap(extra, dateAt(asOf, 71)), 70)
  assert.equal(draftGap(row('TN-440'), dateAt(asOf, 71)), null)
})
