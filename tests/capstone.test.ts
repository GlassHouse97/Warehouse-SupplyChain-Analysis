import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { buildChallenge, challengeCSV, challengeScript } from '../src/capstone'
import { items } from '../src/dataset'

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
// Run the same classic script used by both the web page and the extracted kit.
const budget = runInNewContext(read('public/capstone-model.js') + '\n;globalThis.RidgelineBudget')
const snapshot = structuredClone(items)
const scenario = buildChallenge()
const blank = budget.emptyPlan(scenario)
const baseline = budget.evaluate(scenario, blank)
const notes = ['Recommendation and evidence', 'Trade-off', 'Follow-up']

function order(cases: number[], express = '') {
  return cases.map((quantity, i) => ({
    quantity,
    mode: scenario.products[i].sku === express ? 'express' : 'regular',
  }))
}

test('the offline forecast and every downloadable daily row match the app generator', () => {
  assert.equal(scenario.products.length, 7)
  assert.equal(
    scenario.products.every((p) => p.path.length === 57),
    true,
  )
  const file = read('practice/data/capstone.csv')
  assert.equal(file.split('\r\n').length, 400)
  assert.ok(file === '\uFEFF' + challengeCSV(scenario), 'Refresh the capstone CSV')
  assert.ok(read('public/capstone-data.js') === challengeScript(scenario), 'Refresh the browser exercise')
})

test('both delays affect only the scenario, starting on the original ETA', () => {
  assert.deepEqual(items, snapshot)
  assert.deepEqual(
    scenario.delays.map((d) => [d.id, d.from, d.to]),
    [
      ['PO-5206', '2026-05-25', '2026-06-08'],
      ['PO-5504', '2026-04-24', '2026-05-15'],
    ],
  )
  for (const product of scenario.products) {
    for (const row of product.path) {
      let missing = 0
      if (row.day >= 49 && product.sku === 'BD-660') missing = 55
      if (row.day >= 49 && product.sku === 'WS-560') missing = 63
      if (row.day >= 18 && row.day < 39 && product.sku === 'TG-470') missing = 105
      assert.ok(Math.abs(row.original_close - row.revised_close - missing) < 1e-8)
    }
  }
  assert.deepEqual(buildChallenge(), scenario)
  assert.deepEqual(items, snapshot)
})

test('no-buy comparisons count just the 56 future closes, including stockouts in safety gaps', () => {
  const original = budget.evaluate(scenario, blank, true)
  assert.deepEqual([original.zeroDays, original.gapDays, original.atRisk], [154, 273, 5])
  assert.deepEqual([baseline.zeroDays, baseline.gapDays, baseline.atRisk], [173, 294, 6])
  assert.equal(baseline.left, 2_500_000)
  assert.equal(baseline.spend, 0)
  assert.ok(budget.pending(baseline, notes))
  assert.throws(() => budget.orderCsv(scenario, baseline, baseline))
})

test('a late regular order preserves earlier stockouts, even when closing stock recovers', () => {
  const cases = [0, 0, 254, 0, 0, 0, 0]
  const regular = budget.evaluate(scenario, order(cases)).lines[2]
  const express = budget.evaluate(scenario, order(cases, 'NV-830')).lines[2]
  assert.deepEqual([regular.arrival, regular.first, regular.before, regular.zeroDays], [14, 5, 9, 9])
  assert.deepEqual([express.arrival, express.first, express.before, express.zeroDays], [4, null, 0, 0])
  assert.equal(regular.end, express.end)
  assert.equal(regular.path[13], baseline.lines[2].path[13])
  assert.equal(regular.path[14], baseline.lines[2].path[14] + 254)
  assert.equal(express.price, 4500)
  assert.equal(express.premium, 228_600)
})

test('a close of exactly zero counts as a stockout', () => {
  const pack = budget.evaluate(scenario, order([0, 0, 0, 38, 0, 0, 0])).lines[3]
  assert.deepEqual([pack.end, pack.first, pack.zeroDays], [0, 56, 1])
  const extra = budget.evaluate(scenario, order([0, 0, 0, 39, 0, 0, 0])).lines[3]
  assert.equal(extra.zeroDays, 0)
})

test('two different strategies tie on stockout days but leave different risks', () => {
  const a = budget.evaluate(scenario, order([76, 36, 28, 39, 32, 83, 0], 'NV-830'))
  const b = budget.evaluate(scenario, order([76, 36, 254, 0, 32, 23, 0], 'NV-830'))
  assert.deepEqual(
    [a.spend, a.left, a.premium, a.cases, a.gapDays, a.atRisk],
    [2_498_800, 1200, 25_200, 294, 204, 1],
  )
  assert.deepEqual(
    [b.spend, b.left, b.premium, b.cases, b.gapDays, b.atRisk],
    [2_495_800, 4200, 228_600, 421, 218, 2],
  )
  for (const plan of [a, b]) {
    assert.equal(plan.zeroDays, 46)
    assert.equal(plan.surplus, 13)
    assert.equal(plan.surplusValue, 624)
    assert.equal(budget.pending(plan, notes), '')
    assert.ok(budget.pending(plan, [notes[0], notes[1], '   ']))
  }
  const lines = budget.orderCsv(scenario, baseline, a).split('\r\n')
  assert.equal(lines.length, 8)
  assert.match(lines[3], /"NV-830".*28,"express","2026-04-10","45.00","1260.00",52,46,0,"2026-04-17"/)
  assert.match(lines[7], /"TM-100".*"defer"/)
  assert.ok(lines[3].endsWith('"36.00","252.00",6'))
})

test('money stays in cents through the budget boundary and an overage blocks export', () => {
  // 32 × $98.75 + 182 × $120 = exactly $25,000.
  const exact = budget.evaluate(scenario, order([32, 0, 0, 182, 0, 0, 0], 'BD-660'))
  assert.equal(exact.left, 0)
  assert.equal(budget.pending(exact, notes), '')
  assert.ok(budget.orderCsv(scenario, baseline, exact))
  // 19 × $98.75 + 9 × $36 + 190 × $120 = $25,000.25.
  const over = budget.evaluate(scenario, order([19, 0, 9, 190, 0, 0, 0], 'BD-660'))
  assert.equal(over.left, -25)
  assert.ok(budget.pending(over, notes))
  assert.throws(() => budget.orderCsv(scenario, baseline, over))
})

test('the model rejects malformed lines and invalid quantities before calculating totals', () => {
  assert.equal(budget.validQuantity(0), true)
  for (const value of [-1, 1.5, Infinity, NaN, '', '2', null, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(budget.validQuantity(value), false)
    assert.throws(() => budget.evaluate(scenario, [{ quantity: value, mode: 'regular' }, ...blank.slice(1)]))
  }
  assert.throws(() => budget.evaluate(scenario, blank.slice(1)))
  assert.throws(() => budget.evaluate(scenario, [{ quantity: 1, mode: 'rush' }, ...blank.slice(1)]))
  assert.ok(budget.pending(null, notes))
})
