import type { Item, Rules, Source } from './types'

export type Scope = 'all' | 'category' | 'group' | 'vendor' | 'sku'
export type Settings = Rules & { source: Source }
export type RuleBook = Record<string, Partial<Settings>>
export const scopes: Scope[] = ['all', 'category', 'group', 'vendor', 'sku']
export const limits = { lead: [0, 104], base: [0, 12], buffer: [0, 100], interval: [0.01, 104] } as const
export const keyOf = (scope: Scope, value = '') => scope + ':' + value

// Each field inherits independently. Only a missing lead follows the final source.
export function resolve(item: Item, book: RuleBook): Settings {
  const merged: Partial<Settings> = {}
  for (const scope of scopes) {
    Object.assign(merged, book[keyOf(scope, scope === 'all' ? '' : item[scope])])
  }
  const source = merged.source ?? item.source
  const lead = merged.lead ?? (source === 'Imported' ? 8 : 2)
  return {
    source,
    lead,
    base: merged.base ?? 1,
    buffer: merged.buffer ?? 10,
    interval: merged.interval ?? (lead || 1),
  }
}

export function validRule(rule: unknown): rule is Partial<Settings> {
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) return false
  return Object.entries(rule).every(([key, value]) => {
    if (key === 'source') return value === 'Imported' || value === 'Domestic'
    if (!Object.hasOwn(limits, key) || typeof value !== 'number') return false
    const [min, max] = limits[key as keyof Rules]
    return Number.isFinite(value) && min <= value && value <= max
  })
}
