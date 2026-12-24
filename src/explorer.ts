import { asOf, items } from './dataset'
import { esc, exact, money, productOptions, whole } from './ui'

type Tab = 'items' | 'history' | 'receipts'
type Cell = string | number | null
const labels = { items: 'Items', history: 'History', receipts: 'Receipts' }
const notes = {
  items: `One row per SKU on ${asOf}. Pack counts pieces per case. Cost is in USD per case. Subtract committed cases from on-hand cases to find available stock.`,
  history:
    'One row per SKU and Monday-starting week. Returns reduce both cases and revenue in USD. A dash means missing data. A zero means no net movement.',
  receipts:
    'One row per SKU on an open purchase order. Several SKUs can share a PO. Exclude overdue and undated arrivals when projecting stock.',
}

// The preview and CSV draw from the same rows. Keep precision and nulls until display.
export function rawRows(tab: Tab, sku: string): Cell[][] {
  const selected = items.filter((item) => !sku || item.sku === sku)
  if (tab === 'history') {
    const weeks = selected.flatMap((item) =>
      item.history.map((week) => [item.sku, week.start, week.cases, week.revenue]),
    )
    weeks.sort((a, b) => String(b[1]).localeCompare(String(a[1])))
    return [['sku', 'week_start', 'cases', 'revenue'], ...weeks]
  }
  if (tab === 'receipts') {
    return [
      ['sku', 'po_id', 'eta', 'cases'],
      ...selected.flatMap((item) => item.receipts.map((line) => [item.sku, line.id, line.eta, line.cases])),
    ]
  }
  return [
    ['sku', 'name', 'category', 'group_name', 'vendor', 'source', 'pack', 'cost', 'on_hand', 'committed'],
    ...selected.map((item) => [
      item.sku,
      item.name,
      item.category,
      item.group,
      item.vendor,
      item.source,
      item.pack,
      item.cost,
      item.onHand,
      item.committed,
    ]),
  ]
}

const numeric = new Set(['pack', 'cost', 'on_hand', 'committed', 'cases', 'revenue'])

function display(value: Cell, key: string) {
  if (value === null) return '<span class="muted" title="Missing value">—</span>'
  if (typeof value === 'string') return esc(value)
  return key === 'cost' || key === 'revenue' ? money(value) : exact(value)
}

export function explorer(tab: Tab, sku: string): string {
  const [columns, ...rows] = rawRows(tab, sku)
  const keys = columns.map(String)
  const sample = rows.slice(0, 200)
  const count =
    rows.length > sample.length
      ? `First 200 of ${whole(rows.length)} rows. The CSV includes all matching rows.`
      : `${rows.length} ${rows.length === 1 ? 'row' : 'rows'}`
  const buttons = Object.entries(labels).map(
    ([key, label]) =>
      `<button type="button" data-raw="${key}" class="${key === tab ? 'active' : ''}" aria-pressed="${key === tab}">${label}</button>`,
  )
  const align = (key: string) => (numeric.has(key) ? ' class="num"' : '')
  const headings = keys.map((key) => `<th scope="col"${align(key)}>${key}</th>`).join('')
  const body = sample
    .map(
      (row) => `<tr>${keys.map((key, i) => `<td${align(key)}>${display(row[i], key)}</td>`).join('')}</tr>`,
    )
    .join('')
  return `<section class="panel" aria-label="Source data">
    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Data table">${buttons.join('')}</div>
      <select id="raw-sku" aria-label="Filter data by SKU"><option value="">All items</option>${productOptions(sku)}</select>
      <span class="muted" role="status">${count}</span>
    </div>
    <div class="toolbar muted">${notes[tab]}</div>
    <div class="scroll"><table aria-label="${labels[tab]}">
      <thead><tr>${headings}</tr></thead>
      <tbody>${body || `<tr><td colspan="${keys.length}" class="muted">No matching rows. Choose another item.</td></tr>`}</tbody>
    </table></div>
  </section>`
}
