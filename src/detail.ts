import { asOf } from './dataset'
import { dateAt } from './model'
import { movement, projection } from './charts'
import { evaluateReceipt, type Row } from './report'
import { day, date, exact, icon, identity, money, pill, unit, when, whole } from './ui'
import type { Order } from './types'

export function orderNote(order: Order, safety: number | null) {
  if (order.eta > order.end)
    return '<div class="note warn">This delivery falls beyond the selected end date. Try an earlier arrival or extend the look-ahead.</div>'
  if (order.low === null || safety === null)
    return '<div class="note">Stock or forecast inputs are incomplete. Resolve them before sizing an order.</div>'
  const shortfall = Math.max(0, safety - order.low)
  return `<div class="note">
    <strong>${unit(order.quantity)} for ${day(order.eta)} through ${day(order.end)}</strong>
    <p>The lowest balance is ${exact(order.low)} cases on ${day(order.lowDay)}. Subtract it from the fixed target of ${exact(safety)}. Round the positive gap of ${exact(shortfall)} up to a whole case.</p></div>
    ${order.early === null ? '' : `<div class="note warn"><strong>Earlier receipt needed</strong> · Stock falls below safety on ${day(order.early)}, before this order could arrive.</div>`}`
}
export function feedback(row: Row) {
  return row.flags.length ? `<div class="note warn">${row.flags.join(' ')}</div>` : ''
}
export const metric = (title: string, value: string) =>
  `<div><span>${title}</span><strong>${value}</strong></div>`
export const facts = (r: Row) =>
  `<div class="facts">${metric('On hand', whole(r.item.onHand))}${metric('Committed', whole(r.item.committed))}${metric('Available', whole(r.available))}${metric('Weekly pace', whole(r.forecast.pace))}${metric('Safety stock', whole(r.safety))}</div>`
export const risk = (r: Row) => `<div class="facts">
    ${metric('First gap without POs', when(r.baselineBreach, r.safety === null || r.available === null))}
    ${metric('First gap with POs', when(r.breach, r.safety === null || r.available === null))}
    ${metric('Stockout with POs', when(r.stockout, r.safety === null || r.available === null))}
  </div>`

function receiptTable(row: Row) {
  return row.item.receipts.length
    ? `<div class="scroll"><table><thead><tr><th>Open PO</th><th>ETA</th><th>Cases</th><th>Assessment</th></tr></thead><tbody>
  ${row.item.receipts.map((r) => `<tr><td>${r.id}</td><td>${date(r.eta)}</td><td>${r.cases}</td><td>${evaluateReceipt(row, r).label}</td></tr>`).join('')}
  </tbody></table></div>`
    : '<p class="muted">No open purchase orders.</p>'
}

function precision(r: Row) {
  const { item: i, rules, forecast: f } = r
  const basis = {
    Weekly: 'The model estimates each calendar week from repeated patterns across full years.',
    Monthly:
      'The model estimates monthly rates from complete calendar years, splitting each week evenly across its dates.',
    Flat: 'There is too little history for a seasonal profile. Every date gets the same weight.',
    Unknown: 'The model needs all 13 recent weeks before it can forecast.',
  }
  return `<details class="precision"><summary>Calculation precision</summary>
    <p>Main figures are rounded for display. These inputs show up to six decimal places. Decisions use the underlying values.</p>
    <p><b>Available</b> = ${exact(i.onHand)} on hand − ${exact(i.committed)} committed = <b>${exact(r.available)}</b></p>
    <p><b>${f.method} forecast.</b> ${basis[f.method]} The last 13 complete weeks total ${exact(f.recent)} signed cases. We remove their seasonal effect before forecasting the next 30 days.</p>
    <p><b>Pace</b> = ${exact(f.next30)} forecast cases × 7 ÷ 30 = <b>${exact(f.pace)}</b> per week</p>
    <p><b>Safety</b> = ${exact(f.pace)} × (${rules.base} base + ${rules.lead} lead + ${rules.buffer} ÷ 100) = <b>${exact(r.safety)}</b> cases. The buffer covers a fraction of one week.</p>
    <p>Price per case is ${money(i.cost)}. On-hand value is ${i.onHand === null ? 'unknown' : money(i.onHand * i.cost)}.</p></details>`
}

export function detail(r: Row, weeks: number, isAdded: boolean) {
  const { item: i, rules, regular } = r
  return `<div class="split">${identity(i)}${pill(r.status)}</div>
    <div class="muted">${i.vendor} · ${rules.source} · ${i.category} · ${i.pack} pieces per case</div>
    ${facts(r)}${feedback(r)}${precision(r)}
    <div>${projection(r, weeks)}</div>${risk(r)}
    <button class="text-link" data-chart="${i.sku}">Open daily projection &amp; sales history ${icon('ArrowRight')}</button>
    ${receiptTable(r)}
    <div class="split"><h2>Next regular order</h2><button class="text-link" data-rule="${i.sku}">${icon('Settings2')} Edit rules</button></div>
    <p>${rules.lead} weeks to arrive · Reorder every ${rules.interval} weeks. Size this delivery through the next buying interval, including eligible receipts.</p>
    ${orderNote(regular, r.safety)}
    <div class="actions"><button class="btn primary" data-add="${i.sku}">${icon('ShoppingCart')}${isAdded ? 'View in order builder' : 'Add to order builder'}</button>
    <button class="btn" data-inspect="${i.sku}">${icon('Database')} Raw data</button></div>`
}

export function charts(r: Row, weeks: number, arrival?: number) {
  const i = r.item
  const path = r.path.slice(0, weeks * 7 + 1)
  const history = i.history.slice(-13).reverse()
  const start = arrival ?? r.coverage.eta
  return `<div class="stack"><section class="panel pad stack">
    <div class="split"><button class="item-link" data-detail="${i.sku}">${identity(i)}</button>${pill(r.status)}
      <span class="muted">${i.vendor} · ${r.rules.source} · ${r.forecast.method} forecast</span>
      <button class="btn" data-rule="${i.sku}">${icon('Settings2')} Edit rules</button></div>
    ${facts(r)}${feedback(r)}
    <div>${projection(r, weeks)}</div>${risk(r)}${precision(r)}
  </section>
  <section class="panel pad stack">
    <div class="split"><h2>What if one delivery must cover the full window?</h2>
      <label>Assumed arrival <input type="date" id="arrival" min="${asOf}" max="${dateAt(asOf, weeks * 7)}" value="${start <= weeks * 7 ? dateAt(asOf, start) : ''}"></label></div>
    <p>Move the arrival date to try a different order. This covers the remaining days through ${day(weeks * 7)}. The regular Watchlist order covers one buying interval and stays at ${unit(r.regular.quantity)}. Neither hypothetical order enters the projection.</p>
    ${orderNote(r.coverage, r.safety)}
    <div class="actions"><button class="btn" data-revert-arrival>Use normal lead time</button><button class="btn primary" data-detail="${i.sku}">See regular order ${icon('ArrowRight')}</button></div>
  </section>
  <section class="panel pad stack"><h2>Open receipts</h2>${receiptTable(r)}</section>
  <section class="panel pad stack">
    <details><summary>Daily stock projection · ${path.length} dates</summary>
    <div class="scroll"><table><thead><tr><th>Date</th><th>Demand</th><th>No receipts</th><th>Incoming</th><th>With POs</th><th>Safety</th></tr></thead>
    <tbody>${path.map((p) => `<tr><td>${day(p.day)}</td><td>${p.day ? whole(r.forecast.demand(p.day)) : '0'}</td><td>${whole(p.baseline)}</td><td>${p.incoming}</td><td>${whole(p.balance)}</td><td>${whole(r.safety)}</td></tr>`).join('')}</tbody></table></div></details>
  </section>
  <section class="panel pad stack">
    ${movement(r)}
    <details><summary>Sales history · Last ${history.length} weeks</summary>
    <div class="scroll"><table><thead><tr><th>Week starting</th><th>Net cases</th><th>Revenue</th></tr></thead><tbody>
    ${history.map((h) => `<tr><td>${h.start}</td><td>${whole(h.cases)}</td><td>${h.revenue === null ? '—' : money(h.revenue)}</td></tr>`).join('')}</tbody></table></div></details>
    <button class="text-link" data-inspect="${i.sku}">Inspect full movement history ${icon('ArrowRight')}</button>
  </section></div>`
}
