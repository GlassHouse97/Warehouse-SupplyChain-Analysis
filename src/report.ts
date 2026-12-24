import { items, asOf } from './dataset'
import { dayOf, plan } from './model'
import { resolve, type RuleBook } from './rules'
import type { Receipt } from './types'

export const report = (book: RuleBook, weeks: number) =>
  items.map((item) => {
    const rules = resolve(item, book)
    return { item, rules, ...plan(item, asOf, rules, weeks) }
  })
export type Row = ReturnType<typeof report>[number]
export type Status = Row['status']

// Look through the ETA even if it is beyond the selected Watchlist window.
export function evaluateReceipt(row: Row, receipt: Receipt) {
  const day = receipt.eta ? dayOf(asOf, receipt.eta) : null
  const missing = { before: null, after: null, late: null, gap: null }
  if (day === null || day < 0) {
    return { ...missing, label: day === null ? 'No ETA' : 'Overdue' }
  }
  const after = row.path[day]?.balance
  if (after == null || row.safety === null || !row.forecast.pace) {
    return { ...missing, label: 'Review' }
  }
  const low = (index: number) => row.path[index].balance! < row.safety! - 1e-9
  let start = day
  while (start > 0 && low(start - 1)) start--
  const late = start < day ? start : null
  const gap = low(day) ? row.safety - after : 0
  const label = gap > 0 ? 'Short at ETA' : late !== null ? 'Late for safety' : 'On track'
  return { before: after - receipt.cases, after, late, gap, label }
}

// The source tables use null for missing observations. Keep those fields blank.
export function csv(data: (string | number | null)[][]) {
  return data
    .map((row) =>
      row
        .map((value) => {
          if (value === null) return ''
          if (typeof value === 'number') return String(value)
          const cell = /^[\s]*[=+@-]/.test(value) ? "'" + value : value
          return '"' + cell.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
}
