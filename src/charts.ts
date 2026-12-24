import { day, icon, statuses, whole } from './ui'
import type { Row, Status } from './report'

export function health(rows: Row[], selected: string) {
  let offset = 0
  const keys = Object.keys(statuses) as Status[]
  const arcs: string[] = []
  const legend = keys
    .map((k) => {
      const count = rows.filter((r) => r.status === k).length
      const length = (100 * count) / rows.length
      if (count)
        arcs.push(
          `<circle class="${k}" cx="60" cy="60" r="51" fill="none" stroke="var(--tone)" stroke-width="13" pathLength="100" stroke-dasharray="${Math.max(0.35, length - 0.65)} 100" stroke-dashoffset="${-offset}" />`,
        )
      offset += length
      return `<button data-status="${k}" aria-pressed="${selected === k}" class="${k}"><i></i>${statuses[k]}<b>${count}</b><span>${Math.round(length)}%</span></button>`
    })
    .join('')
  return `<section class="panel health"><h2>Inventory health
    <button class="hint" data-help="health" aria-label="About inventory health">${icon('CircleHelp', 15)}</button></h2>
    <div class="ring-row">
      <button class="ring" data-status="" aria-label="Show all inventory statuses">
        <svg aria-hidden="true" viewBox="0 0 120 120"><g transform="rotate(-90 60 60)">${arcs.join('')}</g></svg>
        <span><strong>${rows.length}</strong> Total SKUs</span>
      </button><div class="legend-rows">${legend}</div>
    </div></section>`
}

type Series = { label: string; values: number[]; color: string; dashed?: boolean }
const pine = '#198364',
  amber = '#dc8840',
  gray = '#8c95a3'
function legend(series: Series[]) {
  return `<div class="lines">${series.map((s) => `<span><i style="border-color:${s.color};border-top-style:${s.dashed ? 'dashed' : 'solid'}"></i>${s.label}</span>`).join('')}</div>`
}

// The range control gives keyboard and touch users the same point values as hover.
function plot(series: Series[], stride: number, small = false, markers: number[] = []) {
  const data = series.flatMap((s) => s.values)
  const end = series[0].values.length - 1
  const step = Math.max(1, Math.ceil((Math.max(...data, 0) - Math.min(...data, 0)) / 4))
  const min = Math.floor(Math.min(...data, 0) / step) * step
  const max = Math.max(step, Math.ceil(Math.max(...data) / step) * step)
  const xs = (i: number) => (i * 100) / end
  const ys = (v: number) => ((max - v) * 100) / (max - min)
  const ticks = Array.from({ length: (max - min) / step + 1 }, (_, i) => max - step * i)
  const paths = series
    .map((s, index) => {
      const points = s.values.map((v, i) => `${xs(i)},${ys(v)}`).join(' ')
      const circles =
        end <= 12
          ? s.values
              .map((v, i) => `<b style="left:${xs(i)}%;top:${ys(v)}%;border-color:${s.color}"></b>`)
              .join('')
          : ''
      return `<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      ${index === 0 && small ? '<defs><linearGradient id="mist" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#7bc8a4" stop-opacity=".32"/><stop offset="1" stop-color="#7bc8a4" stop-opacity=".04"/></linearGradient></defs><polygon points="0,100 ' + points + ' 100,100" fill="url(#mist)"/>' : ''}
      <polyline vector-effect="non-scaling-stroke" fill="none" stroke="${s.color}" stroke-width="${index === 0 ? 2.5 : 2}" ${s.dashed ? 'stroke-dasharray="5 5"' : ''} stroke-linejoin="round" points="${points}"/></svg>${circles}`
    })
    .join('')
  const points = series[0].values.map(
    (_, i) => day(i * stride) + ' · ' + series.map((s) => s.label + ' ' + whole(s.values[i])).join(' · '),
  )
  const labels = Math.min(end, small ? 4 : 5)
  const dates = Array.from({ length: labels + 1 }, (_, n) => Math.round((n * end) / labels))
  return `<div class="plot ${small ? 'compact' : ''}">
    ${ticks.map((v) => `<span class="gridline ${v === 0 ? 'zero' : ''}" style="top:${ys(v)}%"><em>${v}</em></span>`).join('')}
    ${dates.map((i) => `<em class="xlabel" style="left:${xs(i)}%">${day(i * stride)}</em>`).join('')}
    ${paths}
    ${markers.map((i) => `<span class="arrival" style="left:${xs(i)}%;top:${ys(series[0].values[i])}%"></span>`).join('')}
    <input aria-label="Inspect projection" type="range" min="0" max="${end}" value="0" aria-valuetext="${points[0]}" data-points="${points.join('|')}"/>
    <output></output>
  </div>`
}

export function interact(input: HTMLInputElement, fraction?: number) {
  if (!input.dataset.points) return
  if (fraction !== undefined) input.value = String(Math.round(fraction * Number(input.max)))
  const value = input.dataset.points.split('|')[input.valueAsNumber]
  input.setAttribute('aria-valuetext', value)
  const out = input.nextElementSibling as HTMLOutputElement
  out.innerText = value
  const pct = (100 * input.valueAsNumber) / Number(input.max)
  out.style.left = pct + '%'
  out.style.transform = 'translateX(-' + pct + '%)'
}

export function outlook(rows: Row[], weeks: number) {
  const count = (key: 'balance' | 'baseline') =>
    Array.from(
      { length: weeks + 1 },
      (_, i) =>
        rows.filter((r) => {
          const n = r.path[i * 7][key]
          return n !== null && n <= 0
        }).length,
    )
  const series = [
    { label: 'With POs', color: pine, values: count('balance') },
    { label: 'Without POs', color: amber, values: count('baseline'), dashed: true },
  ]
  return `<section class="panel outlook"><div class="split"><h2>Projected stockouts
    <button class="hint" data-help="outlook" aria-label="About projected stockouts">${icon('CircleHelp', 15)}</button></h2>${legend(series)}</div>
    ${plot(series, 7, true)}</section>`
}

export function projection(row: Row, weeks: number) {
  const path = row.path.slice(0, weeks * 7 + 1)
  const safety = row.safety
  if (safety == null || row.available == null)
    return '<p class="note">This projection needs both a known stock balance and 13 complete weeks of sales.</p>'
  const series = [
    { label: 'With POs', color: pine, values: path.map((p) => p.balance!) },
    { label: 'Without POs', color: gray, values: path.map((p) => p.baseline!), dashed: true },
    { label: 'Safety', color: amber, values: path.map(() => safety), dashed: true },
  ]
  return `<div class="split"><h2>Projected cases</h2>${legend(series)}</div>
    ${plot(
      series,
      1,
      false,
      path.filter((p) => p.incoming > 0).map((p) => p.day),
    )}
    <p class="muted">Dots mark estimated arrivals. Negative balances represent unmet demand.</p>`
}

// Net movement can be negative. A missing observation is a dotted column,
// while a measured zero gets a small tick on the zero line.
export function movement(row: Row) {
  const history = row.item.history.slice(-52)
  const data = history.map((h) => h.cases ?? 0)
  const max = Math.max(1, Math.ceil(Math.max(...data)))
  const min = Math.min(0, Math.floor(Math.min(...data)))
  const scale = 100 / (max - min)
  const zero = max * scale
  const points = history.map(
    (h) =>
      h.start + ' · ' + (h.cases === null ? 'No observation' : Number(h.cases.toFixed(4)) + ' net cases'),
  )
  const bars = history
    .map(({ cases }, index) => {
      const height = Math.abs(cases ?? 0) * scale
      const top = cases === null ? 0 : zero - Math.max(0, cases) * scale
      const type =
        cases === null ? 'missing' : cases < 0 ? 'returns' : index >= history.length - 13 ? 'recent' : ''
      return `<i class="${type}" style="top:${top}%;height:${cases === null ? 100 : height}%"></i>`
    })
    .join('')
  return `<h2>Weekly movement · ${history.length} complete weeks</h2>
    <div class="movement plot"><span class="gridline" style="top:0"><em>${max}</em></span>
      <span class="gridline zero" style="top:${zero}%"><em>0</em></span>
      <div class="bars">${bars}</div>
      <span class="history-range">${history[0].start}<span>${history.at(-1)!.start}</span></span>
      <input aria-label="Inspect weekly movement" type="range" min="0" max="${history.length - 1}" value="0" aria-valuetext="${points[0]}" data-points="${points.join('|')}"/>
      <output></output>
    </div>
    <p class="muted">Each bar starts on a Monday. Dark green marks the latest 13 weeks used to estimate pace. Orange marks net returns, and stripes indicate missing observations. Select a week for the signed quantity.</p>`
}
