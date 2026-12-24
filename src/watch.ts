import { health, outlook } from './charts'
import type { Row, Status } from './report'
import { icon, itemLink, pill, esc, options, statuses, unique, when, whole } from './ui'
import { dateAt } from './model'
import { asOf } from './dataset'

export const defaultFilters = {
  status: '',
  category: '',
  source: '',
  vendor: '',
  query: '',
  saved: false,
  early: false,
  sort: '',
  ascending: true,
}
export type Filters = typeof defaultFilters
const columns: Record<string, [string, (r: Row) => number | string | null]> = {
  item: ['Item', (r) => r.item.name],
  status: ['Status', (r) => statuses[r.status]],
  available: ['Available', (r) => r.available],
  pace: ['Pace / wk', (r) => r.forecast.pace],
  safety: ['Safety', (r) => r.safety],
  breach: ['First gap', (r) => r.breach],
  quantity: ['Next PO', (r) => r.regular.quantity],
}
export function matching(rows: Row[], filters: Filters, saved: string[]) {
  const { query, category, source, status, vendor, early, sort, ascending } = filters
  const result = rows.filter(
    ({ item, rules, status: s, regular }) =>
      (!filters.saved || saved.includes(item.sku)) &&
      (!early || regular.early !== null) &&
      (!category || category === item.category) &&
      (!source || source === rules.source) &&
      (!status || s === status) &&
      (!vendor || vendor === item.vendor) &&
      [item.name, item.sku, item.vendor, item.group]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  if (sort) {
    const get = columns[sort][1]
    result.sort((a, b) => {
      const x = get(a),
        y = get(b)
      if (x === null) return y === null ? 0 : 1
      if (y === null) return -1
      return (ascending ? 1 : -1) * (x < y ? -1 : x > y ? 1 : 0)
    })
  }
  return result
}
const pageSize = 12
export function inventoryTable(filtered: Row[], f: Filters, saved: string[], page: number) {
  const start = page * pageSize
  const head = Object.entries(columns)
    .map(([key, [title]]) => {
      const sorted = key === f.sort
      return `<th class="${key}" aria-sort="${sorted ? (f.ascending ? 'ascending' : 'descending') : 'none'}">
      <button data-sort="${key}">${title}${icon(sorted ? (f.ascending ? 'ArrowUp' : 'ArrowDown') : 'ArrowUpDown', 13)}</button></th>`
    })
    .join('')
  const body = filtered
    .slice(start, start + pageSize)
    .map((r) => {
      const sku = r.item.sku
      const kept = saved.includes(sku)
      const early = r.regular.early !== null
      return `<tr data-row="${sku}">
      <td><button class="save ${kept ? 'kept' : ''}" data-save="${sku}" aria-pressed="${kept}" aria-label="Save ${r.item.name}">${icon('Bookmark', 16)}</button></td>
      <td>${itemLink(r)}</td>
      <td>${pill(r.status)}</td>
      <td class="num">${whole(r.available)}</td>
      <td class="num">${whole(r.forecast.pace)}</td>
      <td class="num">${whole(r.safety)}</td>
      <td class="gap ${r.breach === 0 ? 'urgent' : ''}">${when(r.breach, r.safety === null || r.available === null)}</td>
      <td class="num"><button class="text-link" data-detail="${sku}" aria-label="Order calculation for ${r.item.name}">${early ? '<span class="alert" title="Earlier receipt needed">' + icon('TriangleAlert', 14) + '</span>' : ''}${whole(r.regular.quantity)}</button></td>
      <td>${icon('ChevronRight', 16)}</td></tr>`
    })
    .join('')
  const total = filtered.length
  return `<div class="scroll"><table class="inventory"><thead><tr><th aria-label="Bookmark"></th>${head}<th aria-label="Details"></th></tr></thead>
      <tbody>${body}</tbody></table></div>
    ${total === 0 ? '<div class="empty"><b>No items match these filters.</b> <button class="text-link" data-clear>Clear filters</button></div>' : ''}
    <div class="pager"><span role="status">${total ? start + 1 + '–' + Math.min(start + pageSize, total) + ' of ' : ''}${total} items</span>
    <span class="muted">${icon('TriangleAlert', 14)} Earlier receipt needed</span>
    <div class="actions"><button class="btn small" data-page="-1" aria-label="Previous items" ${!start ? 'disabled' : ''}>${icon('ChevronLeft')}</button>
    <button class="btn small" data-page="1" aria-label="Next items" ${start + pageSize >= total ? 'disabled' : ''}>${icon('ChevronRight')}</button></div></div>`
}
export function filterPanel(f: Filters) {
  return `<div class="stack">
    <label>Stock status<select data-filter="status"><option value="">All statuses</option>
      ${Object.entries(statuses)
        .map(([key, name]) => `<option value="${key}" ${key === f.status ? 'selected' : ''}>${name}</option>`)
        .join('')}</select></label>
    <label>Category<select data-filter="category"><option value="">All categories</option>${options(unique('category'), f.category)}</select></label>
    <label>Source<select data-filter="source"><option value="">All sources</option>${options(['Domestic', 'Imported'], f.source)}</select></label>
    <label>Vendor<select data-filter="vendor"><option value="">All vendors</option>${options(unique('vendor'), f.vendor)}</select></label>
    <label class="check"><input data-filter="early" type="checkbox" ${f.early ? 'checked' : ''}> Earlier receipt needed</label>
    <div class="actions"><button class="btn primary" data-close>Show results</button><button class="btn" data-clear>Clear filters</button></div>
  </div>`
}
export function watch(rows: Row[], weeks: number, f: Filters, saved: string[], page: number) {
  const count = [f.status, f.source, f.category, f.vendor, f.early].filter(Boolean).length
  return `<div class="overview">${health(rows, f.status)}${outlook(rows, weeks)}</div>
    <section class="panel"><div class="toolbar watchbar">
      <div class="tabs"><button data-list="all" class="${!f.saved ? 'active' : ''}">All items</button>
        <button data-list="saved" class="${f.saved ? 'active' : ''}">${icon('Bookmark', 15)} Saved${saved.length ? ' (' + saved.length + ')' : ''}</button></div>
      <div class="actions"><label class="search">${icon('Search')}<input id="search" type="search" aria-label="Search inventory" placeholder="Search items or SKU" value="${esc(f.query)}"></label>
        <button class="btn" data-filters>${icon('SlidersHorizontal', 16)} Filters${count ? ' (' + count + ')' : ''}</button>
        <button class="hint" data-help="columns" aria-label="Explain table columns">${icon('CircleHelp', 18)}</button>
      </div>
    </div>
    ${count ? `<div class="applied">${[statuses[f.status as Status], f.category, f.source, f.vendor, f.early ? 'Earlier receipt needed' : ''].filter(Boolean).join(' · ')} <button class="text-link" data-clear>Clear filters ${icon('X', 14)}</button></div>` : ''}
    <div class="mobile-sort"><label>Sort by <select id="mobile-sort"><option value="">Catalog order</option>
    ${Object.entries(columns)
      .flatMap(([key, [name]]) =>
        ['asc', 'desc'].map(
          (order) =>
            `<option value="${key}/${order}" ${f.sort === key && f.ascending === (order === 'asc') ? 'selected' : ''}>${name} ${order === 'asc' ? '↑' : '↓'}</option>`,
        ),
      )
      .join('')}</select></label></div>
    <div id="results">${inventoryTable(matching(rows, f, saved), f, saved, page)}</div></section>
    <p class="foot">All quantities are in cases. Summary charts cover the full catalog. Select an item to see its forecast and order calculation.</p>`
}
export function watchCSV(rows: Row[], weeks: number) {
  const iso = (d: number | null) => (d === null ? null : dateAt(asOf, d))
  const n = (v: number | null) => (v === null ? null : Math.round(v))
  return [
    [
      'sku',
      'item',
      'category',
      'vendor',
      'source',
      'status',
      'on_hand',
      'committed',
      'available',
      'cost_per_case_usd',
      'on_hand_value_usd',
      'weekly_pace',
      'safety',
      'look_ahead_weeks',
      'first_gap_no_po',
      'first_gap_with_po',
      'stockout_with_po',
      'lead_weeks',
      'interval_weeks',
      'next_eta',
      'order_through',
      'next_po_cases',
      'early_gap',
      'notes',
    ],
    ...rows.map((r) => [
      r.item.sku,
      r.item.name,
      r.item.category,
      r.item.vendor,
      r.rules.source,
      statuses[r.status],
      n(r.item.onHand),
      n(r.item.committed),
      n(r.available),
      r.item.cost,
      r.item.onHand === null ? null : r.item.cost * r.item.onHand,
      n(r.forecast.pace),
      n(r.safety),
      weeks,
      iso(r.baselineBreach),
      iso(r.breach),
      iso(r.stockout),
      r.rules.lead,
      r.rules.interval,
      iso(r.regular.eta),
      iso(r.regular.end),
      r.regular.quantity,
      iso(r.regular.early),
      r.flags.join(' '),
    ]),
  ]
}
