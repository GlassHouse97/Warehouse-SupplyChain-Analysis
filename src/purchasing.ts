import { asOf } from './dataset'
import { dateAt, dayOf, plan } from './model'
import { evaluateReceipt, type Row } from './report'
import { day, date, esc, icon, itemLink, money, productOptions, whole } from './ui'

export type Draft = Record<string, { quantity: number; eta: string }>
export function orderLines(rows: Row[], query: string, flagged: boolean) {
  return rows
    .flatMap((row) =>
      row.item.receipts.map((receipt) => ({ row, receipt, ...evaluateReceipt(row, receipt) })),
    )
    .filter(
      ({ row, receipt, label }) =>
        (!flagged || label !== 'On track') &&
        [receipt.id, row.item.name, row.item.sku, row.item.vendor]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (a.receipt.eta ?? '').localeCompare(b.receipt.eta ?? '') || a.receipt.id.localeCompare(b.receipt.id),
    )
}
export function poTable(rows: Row[], query: string, flagged: boolean) {
  const lines = orderLines(rows, query, flagged)
  return `<div class="scroll"><table><thead><tr><th>PO / Vendor</th><th>Item</th><th>ETA</th><th>Cases</th><th>Safety</th><th>Without PO</th><th>With PO</th><th>Assessment</th></tr></thead><tbody>
    ${lines
      .map(
        ({ row, receipt: r, before, after, label, late, gap }) =>
          `<tr><td><strong>${r.id}</strong><small>${row.item.vendor}</small></td>
      <td>${itemLink(row)}</td><td>${date(r.eta)}</td><td>${r.cases}</td><td>${whole(row.safety)}</td>
      <td>${whole(before)}</td><td>${whole(after)}</td>
      <td><span class="pill ${label === 'On track' ? 'Healthy' : label === 'Review' ? 'Review' : label === 'Late for safety' ? 'Low' : 'Stockout'}">${label}</span>
      ${gap ? '<small>Gap of ' + (gap < 1 ? '&lt;1' : whole(gap)) + ' cases</small>' : ''}${late !== null ? '<small>Below since ' + day(late) + '</small>' : ''}</td></tr>`,
      )
      .join('')}
    </tbody></table></div>
    ${!lines.length ? '<p class="empty">No matching PO lines. Try another filter.</p>' : ''}
    <div class="pager" role="status">${new Set(lines.map((x) => x.receipt.id)).size} orders · ${lines.length} lines · ${whole(lines.reduce((s, l) => s + l.receipt.cases, 0))} cases</div>`
}
export function orders(rows: Row[], query: string, flagged: boolean) {
  return `<section class="panel"><div class="toolbar">
    <div class="tabs"><button data-flag="all" class="${!flagged ? 'active' : ''}">All lines</button>
      <button data-flag="issues" class="${flagged ? 'active' : ''}">Needs attention</button></div>
    <label class="search">${icon('Search')}<input id="po-query" type="search" aria-label="Search purchase orders" value="${esc(query)}" placeholder="Search PO, vendor or item"></label>
    <button class="text-link" data-help="receipts">${icon('CircleHelp')} How to read</button>
  </div><div id="po-results">${poTable(rows, query, flagged)}</div></section>`
}
export function draftRows(rows: Row[], draft: Draft) {
  return rows
    .filter((r) => draft[r.item.sku])
    .sort((a, b) => a.item.vendor.localeCompare(b.item.vendor))
    .map((row) => {
      const { quantity, eta } = draft[row.item.sku]
      return { row, quantity, eta, total: quantity * row.item.cost }
    })
}
// A buyer may ask for a date beyond the Watchlist window.
export function draftGap(row: Row, eta: string): number | null {
  const end = dayOf(asOf, eta)
  const target = row.safety
  if (target === null || row.available === null) return null
  const path =
    end <= row.path.length ? row.path : plan(row.item, asOf, { ...row.rules, interval: 104 }, 1).path
  return path.find((p) => p.day < end && p.balance !== null && p.balance < target - 1e-9)?.day ?? null
}
export function builder(rows: Row[], draft: Draft) {
  const lines = draftRows(rows, draft)
  const vendors = [...new Set(lines.map((l) => l.row.item.vendor))]
  return `<div class="stack"><section class="panel pad">
    <div class="split"><div class="actions"><select aria-label="Choose item for draft" id="draft-sku">${productOptions('TM-100')}</select>
      <button class="btn primary" data-add="">${icon('Plus')} Add item</button></div>
      <strong data-draft-figure>${lines.length} ${lines.length === 1 ? 'item' : 'items'} · ${whole(lines.reduce((n, l) => n + l.quantity, 0))} cases · ${money(lines.reduce((n, l) => n + l.total, 0))}</strong>
    </div>
    <p class="muted">Starts with each regular order suggestion. Change the quantity or requested ETA to test a draft. It stays on this device and never affects stock projections.</p>
  </section>
  ${vendors
    .map((vendor) => {
      const group = lines.filter((l) => l.row.item.vendor === vendor)
      return `<section class="panel">
      <div class="toolbar"><h2>${icon('Truck')} ${vendor}</h2><b data-draft-figure>${money(group.reduce((n, l) => n + l.total, 0))}</b></div>
      <div class="scroll"><table><thead><tr><th>Item</th><th>Suggested</th><th>Order cases</th><th>Requested ETA</th><th>Case cost</th><th>Estimated total</th><th></th></tr></thead>
        <tbody>${group
          .map(({ row: r, quantity, eta, total }) => {
            const id = r.item.sku
            const late = draftGap(r, eta)
            return `<tr><td>${itemLink(r)}</td>
          <td>${whole(r.regular.quantity)} · ${day(r.regular.eta)}<small><button class="text-link" data-restore="${id}">Reset line</button></small></td>
          <td><input class="qty" aria-label="Cases for ${r.item.name}" type="number" min="0" max="99999" required value="${quantity}" data-qty="${id}"></td>
          <td><input type="date" aria-label="ETA for ${r.item.name}" required min="${asOf}" max="${dateAt(asOf, 728)}" value="${eta}" data-eta="${id}">
          <small class="urgent" data-draft-figure>${late !== null ? 'Gap by ' + day(late) : ''}</small></td>
          <td>${money(r.item.cost)}</td><td data-draft-figure>${money(total)}</td><td><button class="hint" aria-label="Remove ${r.item.name}" data-remove="${id}">${icon('Trash2')}</button></td></tr>`
          })
          .join('')}</tbody></table></div>
    </section>`
    })
    .join('')}
  ${lines.length ? '' : '<div class="panel empty"><h2>Your draft is empty</h2><p>Add an item above or select a Next PO value on the Watchlist.</p><a class="btn" href="#watchlist">Open Watchlist</a></div>'}
  <p class="note">This is a mock purchase order. Prices are fictional USD per case and exclude freight and tax. No order is sent.</p></div>`
}
