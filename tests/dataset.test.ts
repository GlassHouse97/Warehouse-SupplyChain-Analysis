import assert from 'node:assert/strict'
import test from 'node:test'
import { asOf, items } from '../src/dataset'
import { plan } from '../src/model'

function example(sku: string) {
  const item = items.find((row) => row.sku === sku)
  assert.ok(item, 'Missing example ' + sku)
  const lead = item.source === 'Imported' ? 8 : 2
  return plan(item, asOf, { lead, interval: lead, base: 1, buffer: 10 }, 8)
}

test('one stock record per SKU, one line per PO and SKU, consistent shipment details', () => {
  assert.equal(items.length, 64)
  assert.equal(new Set(items.map((item) => item.sku)).size, items.length)
  const orders = new Map<string, { vendor: string; eta: string | null }>()
  for (const { vendor, receipts, cost, pack } of items) {
    assert.ok(cost > 0 && Number.isInteger(pack) && pack > 0)
    assert.equal(new Set(receipts.map((row) => row.id)).size, receipts.length)
    for (const { id, eta, cases } of receipts) {
      assert.ok(Number.isInteger(cases) && cases > 0)
      if (orders.has(id)) assert.deepEqual(orders.get(id), { vendor, eta })
      orders.set(id, { vendor, eta })
    }
  }
  assert.ok(orders.size < items.flatMap((item) => item.receipts).length)
})

test('history respects calendar cutoffs, pack conversion and signed revenue', () => {
  assert.equal(new Date(asOf).getUTCDay(), 1)
  for (const { pack, history } of items) {
    let next = Date.parse(asOf)
    for (const { start, cases, revenue } of [...history].reverse()) {
      next -= 7 * 86_400_000
      assert.equal(Date.parse(start), next)
      if (cases === null) {
        assert.equal(revenue, null)
        continue
      }
      assert.ok(Math.abs(cases * pack - Math.round(cases * pack)) < 1e-8)
      assert.ok(revenue !== null && Math.sign(revenue) === Math.sign(cases))
    }
  }
})

test('the Trail Mug receipt restores coverage after a four-day dip', () => {
  const p = example('TM-100')
  assert.equal(p.available, 135)
  assert.equal(p.safety, 62)
  assert.equal(p.breach, 26)
  assert.equal(p.path[30].incoming, 100)
  assert.ok(p.path[30].balance! > p.safety)
  assert.equal(p.coverage.lowDay, 29)
  assert.equal(p.coverage.quantity, 10)
})

test('the Lantern excludes unconfirmed dates and the Daypack rounds up only at order time', () => {
  const lantern = example('LT-210')
  assert.equal(
    lantern.path.reduce((sum, row) => sum + row.incoming, 0),
    100,
  )
  assert.equal(lantern.regular.early, 0)
  assert.equal(lantern.regular.quantity, 66)
  const pack = example('PK-320')
  assert.equal(pack.safety, 38.75)
  assert.equal(pack.regular.quantity, 27)
  assert.equal(pack.coverage.quantity, 77)
})

test('the catalog demonstrates fallback methods and missing versus zero movement', () => {
  assert.equal(example('TG-480').forecast.method, 'Monthly')
  assert.equal(example('WP-870').forecast.method, 'Flat')
  assert.equal(example('WS-580').forecast.recent, 0)
  assert.equal(example('HL-280').forecast.recent, null)
  assert.equal(example('TN-440').available, null)
  assert.equal(example('TM-130').available, null)
})
