import assert from 'node:assert/strict'
import test from 'node:test'
import { dateAt, dayOf, forecast, plan } from '../src/model'
import type { Item, Rules, Week } from '../src/types'

const snapshot = '2026-04-06'
const rules: Rules = { lead: 2, interval: 2, base: 1, buffer: 10 }

function history(count = 13, rate = 12.5): Week[] {
  return Array.from({ length: count }, (_, i) => ({
    start: dateAt(snapshot, (i - count) * 7),
    cases: rate,
    revenue: null,
  }))
}

function item(changes: Partial<Item> = {}): Item {
  return {
    sku: 'A',
    name: 'Compass',
    category: 'Trail',
    group: 'Tools',
    vendor: 'A',
    source: 'Domestic',
    pack: 4,
    cost: 15,
    onHand: 70,
    committed: 8,
    history: history(),
    receipts: [],
    ...changes,
  }
}

test('case study: 12.5 cases/week and 62 available, with two different buying windows', () => {
  const result = plan(item(), snapshot, rules, 8)
  assert.equal(result.forecast.method, 'Flat')
  assert.equal(result.forecast.recent, 162.5)
  assert.equal(result.forecast.pace, 12.5)
  assert.equal(result.safety, 38.75) // 12.5 × (1 + 2 + 0.10)
  assert.equal(result.available, 62)
  assert.equal(result.status, 'Healthy')
  assert.equal(result.baselineBreach, 14)
  assert.equal(result.stockout, 35)
  // In four weeks 62 - 4 × 12.5 = 12. Buy ceil(38.75 - 12).
  assert.deepEqual(result.regular, { eta: 14, end: 28, lowDay: 28, low: 12, quantity: 27, early: null })
  // Through week eight the low becomes -38. Buy ceil(38.75 + 38).
  assert.deepEqual(result.coverage, { eta: 14, end: 56, lowDay: 56, low: -38, quantity: 77, early: null })
})

test('coverage settings leave the regular delivery alone, even outside the chart', () => {
  const short = plan(item(), snapshot, rules, 1)
  const shifted = plan(item(), snapshot, rules, 8, 21)
  assert.deepEqual(short.regular, shifted.regular)
  assert.equal(short.coverage.quantity, null)
  assert.equal(short.breach, null)
  assert.equal(shifted.coverage.early, 14)
  assert.equal(shifted.coverage.eta, 21)
  assert.equal(shifted.coverage.quantity, 77)
})

test('same-day orders are combined before checking safety and never alter baseline', () => {
  const receipts = [
    { id: 'first', eta: dateAt(snapshot, 14), cases: 0.5 },
    { id: 'second', eta: dateAt(snapshot, 14), cases: 4.5 },
    { id: 'late', eta: dateAt(snapshot, -1), cases: 200 },
    { id: 'unknown', eta: null, cases: 300 },
  ]
  const result = plan(item({ receipts }), snapshot, rules, 8)
  assert.equal(result.path[14].incoming, 5)
  assert.equal(result.path[14].baseline, 37)
  assert.equal(result.path[14].balance, 42)
  assert.equal(result.baselineBreach, 14)
  assert.equal(result.breach, 16)
  assert.equal(result.regular.quantity, 22)
  assert.ok(result.flags.some((flag) => flag.includes('late')))
  assert.ok(result.flags.some((flag) => flag.includes('unknown')))
})

test('size against the lowest day, even when a late delivery restores safety', () => {
  const receipts = [{ id: 'late save', eta: dateAt(snapshot, 27), cases: 100 }]
  const result = plan(item({ receipts }), snapshot, rules, 8, 27)
  assert.equal(result.breach, 14)
  assert.equal(result.regular.lowDay, 26)
  assert.equal(result.regular.quantity, 24)
  assert.equal(result.coverage.early, 14)
  assert.equal(result.coverage.quantity, 0)
  assert.equal(result.stockout, null)
})

test('today’s receipt changes the projection but cannot rewrite the opening stock', () => {
  const receipts = [{ id: 'today', eta: snapshot, cases: 100 }]
  const result = plan(item({ onHand: 8, receipts }), snapshot, rules, 4)
  assert.equal(result.status, 'Stockout')
  assert.equal(result.baselineBreach, 0)
  assert.deepEqual(result.path[0], { day: 0, baseline: 0, balance: 100, incoming: 100 })
  assert.equal(result.breach, null)
  assert.equal(result.stockout, null)
})

test('fractional stock at the threshold is safe, just below it is low', () => {
  const at = plan(item({ onHand: 46.75 }), snapshot, rules, 1)
  const low = plan(item({ onHand: 46.74 }), snapshot, rules, 1)
  assert.equal(at.status, 'Healthy')
  assert.equal(at.breach, 1)
  assert.equal(low.status, 'Low')
  assert.equal(low.breach, 0)
  assert.equal(low.regular.early, 0)
  assert.equal(low.regular.quantity, 51)
})

test('an unloaded week, unknown commitment and a measured zero stay distinct', () => {
  const incomplete = history(100)
  incomplete[incomplete.length - 2].cases = null
  const missing = plan(item({ history: incomplete }), snapshot, rules, 8)
  assert.equal(missing.forecast.method, 'Unknown')
  assert.equal(missing.forecast.pace, null)
  assert.equal(missing.regular.quantity, null)
  assert.equal(missing.path[0].balance, 62)
  assert.equal(missing.path[1].balance, null)
  const unknown = plan(item({ committed: null }), snapshot, rules, 8)
  assert.equal(unknown.status, 'Review')
  assert.equal(unknown.available, null)
  assert.equal(unknown.path[0].balance, null)
  assert.equal(unknown.safety, 38.75)
  const zero = plan(item({ history: history(13, 0) }), snapshot, rules, 8)
  assert.equal(zero.status, 'Review')
  assert.equal(zero.forecast.recent, 0)
  assert.equal(zero.forecast.pace, 0)
})

test('returns are signed and a partial week does not enter the rate', () => {
  const weeks = history(13, 1)
  weeks[0].cases = -2.25
  weeks.push({ start: snapshot, cases: 500, revenue: 5000 })
  const positive = forecast(weeks, snapshot)
  assert.equal(positive.recent, 9.75)
  assert.equal(positive.pace, 0.75)
  weeks[0].cases = -20
  const negative = forecast(weeks, snapshot)
  assert.equal(negative.recent, -8)
  assert.equal(negative.next30, 0)
})

test('only a recurring event gets a weekly lift, and the daily path ties to the forecast', () => {
  const weeks = history(120, 10)
  // Both dates are Mondays of ISO week 15 in their respective years.
  weeks.find((row) => row.start === '2024-04-08')!.cases = 50
  const isolated = forecast(weeks, snapshot)
  assert.equal(isolated.method, 'Weekly')
  assert.equal(isolated.pace, 10)
  weeks.find((row) => row.start === '2025-04-07')!.cases = 50
  const repeated = forecast(weeks, snapshot)
  assert.ok(repeated.pace! > 10)
  assert.equal(repeated.demand(1), repeated.demand(6))
  assert.ok(repeated.demand(6)! > repeated.demand(7)!)
  const projection = plan(item({ history: weeks }), snapshot, rules, 8)
  assert.ok(Math.abs(62 - projection.path[30].baseline! - repeated.next30!) < 1e-9)
  // With just one eligible 53rd-week sample or none, use the adjacent weeks.
  const monday53 = dayOf(snapshot, '2026-12-28')
  assert.equal(repeated.demand(monday53), repeated.demand(monday53 + 7))
})

test('monthly fallback needs a fully observed calendar year and respects seasonality', () => {
  const weeks = history(70, 10)
  for (const row of weeks) if (row.start.startsWith('2025-04')) row.cases = 40
  const monthly = forecast(weeks, snapshot)
  assert.equal(monthly.method, 'Monthly')
  assert.ok(monthly.pace! > 10)
  weeks.find((row) => row.start === '2025-06-02')!.cases = null
  assert.equal(forecast(weeks, snapshot).method, 'Flat')
})

test('calendar offsets survive leap days and fractional lead weeks', () => {
  assert.equal(dateAt('2024-02-28', 2), '2024-03-01')
  assert.equal(dayOf('2024-03-08', '2024-03-12'), 4)
  const result = plan(item(), snapshot, { ...rules, lead: 10 / 7, interval: 1.5 }, 4)
  assert.equal(result.regular.eta, 10)
  assert.equal(result.regular.end, 21)
  assert.throws(() => plan(item(), snapshot, rules, 27), RangeError)
  assert.throws(() => plan(item(), snapshot, { ...rules, lead: Infinity }, 4), RangeError)
})

test('a PO outside both sizing windows is assessed without widening the alerts', () => {
  const receipts = [{ id: 'later', eta: dateAt(snapshot, 65), cases: 50 }]
  const result = plan(item({ receipts }), snapshot, rules, 1)
  assert.equal(result.path[65].incoming, 50)
  assert.equal(result.breach, null)
  assert.equal(result.stockout, null)
  assert.equal(result.regular.quantity, 27)
})

test('fractional daily steps do not add a case after two 104-week intervals', () => {
  const long = { lead: 104, interval: 104, base: 1, buffer: 0 }
  const result = plan(item({ history: history(13, 20) }), snapshot, long, 8)
  assert.equal(result.regular.low, 62 - 208 * 20)
  assert.equal(result.regular.quantity, 105 * 20 + 208 * 20 - 62)
})
