import './style.css'
import { asOf } from './dataset'
import { dateAt, dayOf, plan } from './model'
import { csv, report, type Row } from './report'
import { keyOf, type Scope, type Settings } from './rules'
import { editRules, loadPreferences, persist, readRule } from './preferences'
import { icon, repo, landscape, productOptions, download, unique } from './ui'
import { interact } from './charts'
import { charts, detail } from './detail'
import { builder, orders, draftRows, poTable } from './purchasing'
import { defaultFilters, filterPanel, inventoryTable, matching, watch, watchCSV } from './watch'
import { explorer, rawRows } from './explorer'
import { course, lessons } from './lessons'
import { help } from './help'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const app = $('#app')
const dialog = $<HTMLDialogElement>('#drawer')
const prefs = loadPreferences()
const pages = {
  watchlist: [
    'Watchlist',
    'ListChecks',
    'Inventory watchlist',
    'Review current stock and upcoming replenishment needs.',
  ],
  charts: [
    'Item charts',
    'ChartNoAxesCombined',
    'Item charts',
    'Compare daily stock projections with and without scheduled receipts.',
  ],
  orders: [
    'PO analysis',
    'Truck',
    'Purchase order analysis',
    'Check whether each open delivery arrives in time and restores safety.',
  ],
  builder: ['Order builder', 'ShoppingCart', 'Order builder', 'Build a practice purchase order by vendor.'],
  lessons: [
    'Guided lessons',
    'GraduationCap',
    'Guided lessons',
    'Follow a buyer through five decisions. Choose an answer to reveal the calculation.',
  ],
  data: [
    'Data explorer',
    'Database',
    'Data explorer',
    'Inspect the fictional inputs or download them to rebuild the analysis.',
  ],
} as const
type Page = keyof typeof pages
let weeks = 8
let rows = report(prefs.book, weeks)
const rowFor = (sku: string) => rows.find((r) => r.item.sku === sku)!
let filters = { ...defaultFilters }
let page = 0
let chartSku = 'TM-100'
let arrival: number | undefined
let rawTab: Parameters<typeof explorer>[0] = 'items'
let rawSku = ''
let poQuery = ''
let flagged = false
let lesson = Math.max(
  0,
  course.findIndex((_, i) => !prefs.done.includes(i)),
)
let choice: number | null = null
let scope: Scope = 'all'
let target = ''
let returnDetail = ''
let timer: number

function notify(text: string) {
  clearTimeout(timer)
  $('#notice').textContent = text
  timer = window.setTimeout(() => ($('#notice').textContent = ''), 3400)
}
function save() {
  if (!persist(prefs)) notify('Browser storage is unavailable. Changes will last for this visit.')
}
function route(): Page {
  const key = location.hash.slice(1)
  return Object.hasOwn(pages, key) ? (key as Page) : 'watchlist'
}
function go(view: Page) {
  dialog.close()
  if (route() === view) {
    render()
    window.scrollTo(0, 0)
  } else location.hash = view
}
function nav(key: Page) {
  const [label, mark] = pages[key]
  const count = key === 'builder' ? Object.keys(prefs.draft).length : 0
  return `<a href="#${key}" ${route() === key ? 'aria-current="page"' : ''}>${icon(mark, 19)} ${label}
    ${count ? '<span class="count">' + count + '</span>' : ''}
    ${key === 'lessons' ? '<span class="count">' + prefs.done.length + '/5</span>' : ''}</a>`
}
function sidebar() {
  return `<aside id="sidebar">
    <a href="#watchlist" class="brand"><img src="/ridge.svg" alt="" width="41" height="41"><span>Ridgeline<small>Supply Chain Lab</small></span></a>
    <nav aria-label="Main">
      <h3>Workspace</h3>${nav('watchlist')}${nav('charts')}${nav('orders')}${nav('builder')}
      <button data-rule="">${icon('Settings2', 19)} Planning rules${Object.keys(prefs.book).length ? '<span class="count">' + Object.keys(prefs.book).length + '</span>' : ''}</button>
      <h3>Learn</h3>${nav('lessons')}
      <a href="/practice.html" target="_blank" rel="noopener">${icon('BookOpen', 19)} Case studies ${icon('ArrowUpRight', 15)}</a>
      <a href="/capstone.html" target="_blank" rel="noopener" class="challenge-link">${icon('Flag', 19)} $25k capstone ${icon('ArrowUpRight', 15)}</a>
      ${nav('data')}
      <a href="${repo}/blob/main/docs/build-your-own.md" target="_blank" rel="noopener noreferrer">${icon('FileText', 19)} Build guide ${icon('ArrowUpRight', 15)}</a>
    </nav>
    <div class="scene">${landscape()}</div>
    <a class="source-link" href="${repo}" target="_blank" rel="noopener noreferrer">${icon('FileText', 17)} View on GitHub ${icon('ArrowUpRight', 16)}</a>
    </aside><button class="shade" aria-label="Close navigation" data-menu></button>`
}
function top(view: Page) {
  return `<header><button class="menu" data-menu aria-label="Toggle navigation">${icon('Menu', 23)}</button>
    <div class="warehouse">${icon('Warehouse', 19)} Pinecrest Outfitters <span>/</span> <span>Main warehouse</span></div>
    <div class="actions"><span class="demo"><i></i>Synthetic data</span>
      <span class="snapshot">${icon('CalendarDays', 16)} Apr 6, 2026</span>
      ${view === 'lessons' ? '' : `<a class="btn start" href="#lessons">${icon('GraduationCap', 18)} ${prefs.done.length === 5 ? 'Review lessons' : prefs.done.length ? 'Resume lessons' : 'Start learning'} ${icon('ArrowRight', 15)}</a>`}
    </div></header>`
}
function heading(view: Page) {
  const [, , title, subtitle] = pages[view]
  const look = `<label class="look">Look ahead <select id="weeks">${Array.from(
    { length: 26 },
    (_, i) =>
      `<option value="${i + 1}" ${weeks === i + 1 ? 'selected' : ''}>${i + 1} week${i ? 's' : ''}</option>`,
  ).join('')}</select></label>`
  const exp = `<button class="btn primary" data-export ${view === 'builder' && !Object.keys(prefs.draft).length ? 'disabled' : ''}>${icon('Download', 16)} Export CSV</button>`
  return `<div class="heading"><div><h1>${title}</h1><p>${subtitle}</p></div>
    <div class="actions">
      ${view === 'charts' ? '<select id="chart-item" aria-label="Choose item">' + productOptions(chartSku) + '</select>' : ''}
      ${view === 'watchlist' || view === 'charts' ? look : ''}
      ${view === 'data' || view === 'lessons' ? `<a class="btn" href="/downloads/Ridgeline-Practice.zip" download>${icon('Download', 16)} Download practice kit</a>` : ''}
      ${view === 'lessons' ? '<a class="btn primary" href="/practice.html" target="_blank" rel="noopener">Try case studies ↗</a>' : ''}
      ${['watchlist', 'data', 'builder'].includes(view) ? exp : ''}
    </div></div>`
}
function content(view: Page) {
  switch (view) {
    case 'watchlist':
      return watch(rows, weeks, filters, prefs.saved, page)
    case 'orders':
      return orders(rows, poQuery, flagged)
    case 'builder':
      return challengeLink() + builder(rows, prefs.draft)
    case 'lessons':
      return challengeLink() + lessons(lesson, prefs.done, choice)
    case 'data':
      return explorer(rawTab, rawSku)
    case 'charts': {
      const r = rowFor(chartSku)
      return charts(
        arrival === undefined ? r : { ...r, ...plan(r.item, asOf, r.rules, weeks, arrival) },
        weeks,
        arrival,
      )
    }
  }
}
function challengeLink() {
  return `<a class="challenge-banner" href="/capstone.html" target="_blank" rel="noopener">
    ${icon('Flag', 22)}
    <span><b>Can you stretch $25,000 across seven products?</b>
    <small>Respond to two supplier delays, compare orders and defend your decision.</small></span>
    <strong>Try the capstone ↗</strong></a>`
}
function render() {
  const view = route()
  document.title = pages[view][2] + ' · Ridgeline'
  app.innerHTML = `${sidebar()}<div class="workspace">${top(view)}<main class="view-${view}">${heading(view)}${content(view)}</main></div>`
  for (const node of app.querySelectorAll<HTMLInputElement>('[data-points]')) interact(node)
}
function modal(title: string, body: string, narrow = false) {
  dialog.innerHTML = `<div class="drawer-title"><h2 id="dialog-title">${title}</h2>
    <button autofocus data-close aria-label="Close">${icon('X', 21)}</button></div><div class="drawer-content stack">${body}</div>`
  dialog.classList.toggle('narrow', narrow)
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  for (const node of dialog.querySelectorAll<HTMLInputElement>('[data-points]')) interact(node)
}
function openItem(sku: string) {
  modal('Item details', detail(rowFor(sku), weeks, !!prefs.draft[sku]))
}
function ruleEditor(s: Scope, value?: string) {
  scope = s
  target = value ?? (s === 'all' ? '' : s === 'sku' ? 'TM-100' : unique(s)[0])
  modal('Planning rules', editRules(prefs.book, scope, target), true)
}
function applyRule(values: Partial<Settings>) {
  const key = keyOf(scope, target)
  if (Object.keys(values).length) prefs.book[key] = values
  else delete prefs.book[key]
  rows = report(prefs.book, weeks)
  page = 0
  dialog.close()
  render()
  if (returnDetail) openItem(returnDetail)
  notify('Planning rules updated')
  save()
}
function addToDraft(r: Row, reset = false) {
  if (!prefs.draft[r.item.sku] || reset) {
    prefs.draft[r.item.sku] = { quantity: r.regular.quantity ?? 0, eta: dateAt(asOf, r.regular.eta) }
    save()
    notify(reset ? 'Line restored' : 'Added ' + r.item.name + ' to draft')
  } else notify(r.item.name + ' is already in the draft')
  go('builder')
}
function exportCSV() {
  if (route() === 'data') download(rawTab, csv(rawRows(rawTab, rawSku)))
  if (route() === 'watchlist')
    download('watchlist', csv(watchCSV(matching(rows, filters, prefs.saved), weeks)))
  if (route() === 'builder')
    download(
      'practice-order',
      csv([
        ['vendor', 'sku', 'item', 'cases', 'requested_eta', 'case_cost_usd', 'estimated_total_usd'],
        ...draftRows(rows, prefs.draft).map(({ row: r, quantity, eta, total }) => [
          r.item.vendor,
          r.item.sku,
          r.item.name,
          quantity,
          eta,
          r.item.cost,
          total,
        ]),
      ]),
    )
}
const closeMenu = () => app.classList.remove('nav-open')
function toggleMenu() {
  app.classList.toggle('nav-open')
  if (app.classList.contains('nav-open')) $('#sidebar a').focus()
}

dialog.addEventListener('close', () => {
  if (!dialog.open) dialog.replaceChildren()
})

document.addEventListener('click', (event) => {
  const el = event.target as HTMLElement
  if (el === dialog && event.clientX < dialog.getBoundingClientRect().left) {
    dialog.close()
    return
  }
  if (el.closest('a')) {
    closeMenu()
    return
  }
  const control = el.closest<HTMLElement>('button,[data-row]')
  if (!control) return
  const d = control.dataset
  if ('menu' in d) return toggleMenu()
  closeMenu()
  if ('close' in d) return dialog.close()
  if (d.help) {
    const [title, body] = help[d.help as keyof typeof help]
    return modal(title, body, true)
  }
  if (d.detail || d.row) return openItem((d.detail || d.row)!)
  if ('rule' in d) {
    returnDetail = dialog.open && d.rule ? d.rule : ''
    return d.rule ? ruleEditor('sku', d.rule) : ruleEditor('all')
  }
  if ('resetRule' in d) return applyRule({})
  if (d.existing) {
    const [s, id] = d.existing.split(':')
    return ruleEditor(s as Scope, id)
  }
  if (d.chart) {
    chartSku = d.chart
    arrival = undefined
    return go('charts')
  }
  if (d.inspect) {
    rawSku = d.inspect
    rawTab = 'history'
    return go('data')
  }
  if ('add' in d) return addToDraft(rowFor(d.add || $<HTMLSelectElement>('#draft-sku').value))
  if (d.restore) return addToDraft(rowFor(d.restore), true)
  if ('export' in d) return exportCSV()
  if ('filters' in d) return modal('Watchlist filters', filterPanel(filters), true)
  if ('clear' in d) {
    dialog.close()
    filters = { ...defaultFilters }
    page = 0
  }
  if ('status' in d) {
    filters.status = filters.status === d.status ? '' : d.status!
    page = 0
  }
  if (d.list) {
    filters.saved = d.list === 'saved'
    page = 0
  }
  if (d.sort) {
    filters.ascending = d.sort !== filters.sort || !filters.ascending
    filters.sort = d.sort
    page = 0
  }
  if (d.save) {
    prefs.saved = prefs.saved.includes(d.save)
      ? prefs.saved.filter((s) => s !== d.save)
      : [...prefs.saved, d.save]
    if (filters.saved) page = 0
    save()
  }
  if (d.page) page += Number(d.page)
  if (d.flag) flagged = d.flag === 'issues'
  if (d.raw) rawTab = d.raw as typeof rawTab
  if ('revertArrival' in d) arrival = undefined
  if (d.remove) {
    delete prefs.draft[d.remove]
    save()
  }
  if (d.lesson) {
    lesson = Number(d.lesson)
    choice = null
    window.scrollTo(0, 0)
  }
  if (d.choice) {
    choice = Number(d.choice)
    if (course[lesson].answer === choice && !prefs.done.includes(lesson)) {
      prefs.done.push(lesson)
      save()
    }
  }
  render()
  if (d.page) $('.watchbar').scrollIntoView({ block: 'start' })
  if (d.choice) {
    const feedback = $('.lesson-choices + .note')
    feedback.scrollIntoView({ block: 'nearest' })
    $(`[data-choice="${choice}"]`).focus({ preventScroll: true })
  }
})

document.addEventListener('input', (event) => {
  const el = event.target as HTMLInputElement
  if (el.dataset.points) interact(el)
  if (el.id === 'search') {
    filters.query = el.value
    page = 0
    $('#results').innerHTML = inventoryTable(matching(rows, filters, prefs.saved), filters, prefs.saved, page)
  }
  if (el.id === 'po-query') {
    poQuery = el.value
    $('#po-results').innerHTML = poTable(rows, poQuery, flagged)
  }
})
document.addEventListener('pointermove', (event) => {
  const el = event.target as HTMLInputElement
  if (el.dataset.points && event.pointerType === 'mouse') {
    const rect = el.getBoundingClientRect()
    interact(el, (event.clientX - rect.left) / rect.width)
  }
})
document.addEventListener('change', (event) => {
  const el = event.target as HTMLInputElement
  const d = el.dataset
  if (d.points) return
  if (el.id === 'mobile-sort') {
    const [key, order] = el.value.split('/')
    filters.sort = key
    filters.ascending = order !== 'desc'
    page = 0
  }
  if (el.id === 'scope') return ruleEditor(el.value as Scope)
  if (el.id === 'target') return ruleEditor(scope, el.value)
  if (el.closest('#rules-form') || el.id === 'draft-sku' || el.type === 'search') return
  if (el.id === 'weeks') {
    weeks = Number(el.value)
    arrival = undefined
    rows = report(prefs.book, weeks)
    page = 0
  }
  if (el.id === 'chart-item') {
    chartSku = el.value
    arrival = undefined
  }
  if (el.id === 'raw-sku') rawSku = el.value
  if (el.id === 'arrival') {
    if (!el.checkValidity()) return el.reportValidity()
    arrival = el.value ? dayOf(asOf, el.value) : undefined
  }
  if (d.filter) {
    if (d.filter === 'early') filters.early = el.checked
    else filters[d.filter as 'source' | 'vendor' | 'category' | 'status'] = el.value
    page = 0
  }
  if (d.qty || d.eta) {
    if (!el.checkValidity()) {
      notify('Check the draft quantity or date. Restored the previous value.')
      render()
      return
    }
    if (d.qty) prefs.draft[d.qty].quantity = Number(el.value)
    if (d.eta) prefs.draft[d.eta].eta = el.value
    save()
    // Preserve focus and the next click when a quantity field loses focus.
    // Only the totals and timing notes need to change while editing a draft.
    const fragment = document.createElement('template')
    fragment.innerHTML = builder(rows, prefs.draft)
    const figures = fragment.content.querySelectorAll('[data-draft-figure]')
    app.querySelectorAll('[data-draft-figure]').forEach((node, index) => {
      node.textContent = figures[index].textContent
    })
    return
  }
  render()
})
document.addEventListener('submit', (event) => {
  const form = event.target as HTMLFormElement
  if (form.id === 'rules-form') {
    event.preventDefault()
    applyRule(readRule(form))
  }
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu()
})
window.addEventListener('hashchange', () => {
  dialog.close()
  closeMenu()
  render()
  window.scrollTo(0, 0)
})
render()
