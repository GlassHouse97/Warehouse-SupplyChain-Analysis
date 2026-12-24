// All dates are ISO YYYY-MM-DD. Day 0 is the start of a Monday.
// All stock and movement figures are case equivalents at one planning site.
export type Source = 'Imported' | 'Domestic'
export interface Week {
  start: string
  cases: number | null
  revenue: number | null
}
export interface Receipt {
  id: string
  eta: string | null
  cases: number
}
export interface Item {
  sku: string
  name: string
  category: string
  group: string
  vendor: string
  source: Source
  pack: number
  cost: number
  onHand: number | null
  committed: number | null
  history: Week[]
  receipts: Receipt[]
}
export interface Rules {
  lead: number // weeks
  base: number // weeks
  buffer: number // percentage of one week
  interval: number // weeks
}
export interface Forecast {
  method: 'Weekly' | 'Monthly' | 'Flat' | 'Unknown'
  recent: number | null // signed cases over last 13 complete weeks
  next30: number | null
  pace: number | null
  demand: (day: number) => number | null
}
export interface Point {
  day: number
  baseline: number | null
  balance: number | null // including eligible receipts
  incoming: number
}
export interface Order {
  eta: number
  end: number
  lowDay: number | null
  low: number | null
  quantity: number | null
  early: number | null // first pre-ETA safety breach within horizon of this order
}
export interface Plan {
  forecast: Forecast
  available: number | null
  safety: number | null
  status: 'Stockout' | 'Low' | 'Healthy' | 'Review' // NOW, <=0 available, below safety, meets target, unknown
  path: Point[] // includes day 0 through at least horizon * 7
  baselineBreach: number | null // first below safety in chosen horizon
  breach: number | null // first below safety with eligible receipts in chosen horizon
  stockout: number | null // first <=0 with eligible receipts within horizon
  regular: Order // ETA through ETA + interval
  coverage: Order // ETA through horizon, quantity unknown if ETA > horizon
  flags: string[] // human-readable data quality caveats
}
