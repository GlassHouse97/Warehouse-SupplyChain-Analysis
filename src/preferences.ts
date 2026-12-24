import { items, asOf } from './dataset'
import { dateAt } from './model'
import { keyOf, limits, scopes, validRule, type RuleBook, type Scope, type Settings } from './rules'
import type { Draft } from './purchasing'
import { esc, icon, options, productOptions, unique } from './ui'
import type { Rules } from './types'

export interface Preferences {
  book: RuleBook
  saved: string[]
  draft: Draft
  done: number[]
}
const key = 'ridgeline.lab.v1'
const known = (id: string) => items.some((i) => i.sku === id)
const validKeys = new Set(
  scopes.flatMap((scope) => items.map((i) => keyOf(scope, scope === 'all' ? '' : i[scope]))),
)
export function loadPreferences(): Preferences {
  const empty = { book: {}, saved: [], draft: {}, done: [] }
  try {
    const data: Preferences = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      !data ||
      !data.book ||
      !data.draft ||
      Array.isArray(data.book) ||
      Array.isArray(data.draft) ||
      typeof data.book !== 'object' ||
      typeof data.draft !== 'object' ||
      !Array.isArray(data.saved) ||
      !data.saved.every(known) ||
      !Array.isArray(data.done) ||
      !data.done.every((i) => Number.isInteger(i) && i >= 0 && i < 5) ||
      !Object.entries(data.book).every(([scope, rule]) => validKeys.has(scope) && validRule(rule)) ||
      !Object.entries(data.draft).every(
        ([sku, { quantity, eta }]) =>
          known(sku) &&
          Number.isInteger(quantity) &&
          quantity >= 0 &&
          quantity <= 99999 &&
          /^\d{4}-\d{2}-\d{2}$/.test(eta) &&
          eta >= asOf &&
          eta <= dateAt(asOf, 728) &&
          dateAt(eta, 0) === eta,
      )
    )
      return empty
    return data
  } catch {
    return empty
  }
}
export function persist(data: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
const scopeNames = { all: 'All items', category: 'Category', group: 'Group', vendor: 'Vendor', sku: 'Item' }
const fieldNames = {
  lead: 'Lead time (weeks)',
  interval: 'Order every (weeks)',
  base: 'Base weeks',
  buffer: 'Buffer (%)',
}
export function editRules(book: RuleBook, scope: Scope, value: string) {
  const rule = book[keyOf(scope, value)] ?? {}
  const list = scope === 'all' ? '' : scope === 'sku' ? productOptions(value) : options(unique(scope), value)
  const fields = (Object.keys(fieldNames) as (keyof Rules)[])
    .map((k) => {
      const [min, max] = limits[k]
      return `<label>${fieldNames[k]}<input name="${k}" value="${rule[k] ?? ''}" type="number" min="${min}" max="${max}" step="any" placeholder="Inherit"></label>`
    })
    .join('')
  return `<form id="rules-form" class="stack">
    <p>Change an assumption to see how the target and next order respond. Blank fields inherit from broader rules.</p>
    <label>Apply to<select id="scope">${scopes.map((s) => `<option value="${s}" ${s === scope ? 'selected' : ''}>${scopeNames[s]}</option>`).join('')}</select></label>
    ${list ? `<label>${scopeNames[scope]}<select id="target">${list}</select></label>` : ''}
    <label>Source<select name="source"><option value="">Inherit</option>${options(['Domestic', 'Imported'], rule.source ?? '')}</select></label>
    <div class="fields">${fields}</div>
    <div class="note"><strong>Default assumptions</strong><p>Domestic items take 2 weeks, imports take 8. Orders repeat at that interval, or weekly for zero lead. Safety adds 1 base week and 10% of one week’s pace.</p>
    <p>Each field follows this order from broadest to most specific.</p><b>All items → Category → Group → Vendor → Item</b></div>
    <div class="actions"><button type="submit" class="btn primary">Apply rules</button><button type="button" class="btn" data-reset-rule>${icon('RotateCcw', 15)} Clear this rule</button></div>
    <p class="muted">Changes stay in this browser. The lessons always use the original defaults.</p>
    ${
      Object.keys(book).length
        ? `<h2>Active overrides</h2>${Object.entries(book)
            .map(([key, values]) => {
              const [type, id] = key.split(':')
              return `<button type="button" data-existing="${esc(key)}" class="btn">${scopeNames[type as Scope]} ${esc(id)} · ${Object.keys(values).join(', ')} ${icon('ChevronRight', 14)}</button>`
            })
            .join('')}`
        : ''
    }
  </form>`
}
export function readRule(form: HTMLFormElement): Partial<Settings> {
  const rule = Object.fromEntries(
    [...new FormData(form)].filter(([, v]) => v !== '').map(([k, v]) => [k, k === 'source' ? v : Number(v)]),
  )
  if (!validRule(rule)) throw new Error('Check the rule values.')
  return rule
}
