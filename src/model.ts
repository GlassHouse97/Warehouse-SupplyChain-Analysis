import type { Forecast, Item, Order, Plan, Point, Rules, Week } from './types'

// UTC day numbers keep a simulated day exactly one day long across clock changes.
const DAY = 86_400_000
const serial = (date: string) => Date.parse(date) / DAY
const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)
const monday = (day: number) => day - ((new Date(day * DAY).getUTCDay() + 6) % 7)

export const dateAt = (asOf: string, day: number) => dateOf(serial(asOf) + day)
export const dayOf = (asOf: string, isoDate: string) => serial(isoDate) - serial(asOf)

// January 4 belongs to ISO week 1. The Thursday identifies the week-year,
// which can differ from the calendar year at either end of December/January.
function firstMonday(year: number) {
  return monday(Date.UTC(year, 0, 4) / DAY)
}

function isoWeek(day: number) {
  const start = monday(day)
  const year = new Date((start + 3) * DAY).getUTCFullYear()
  return { year, week: 1 + (start - firstMonday(year)) / 7 }
}

const sum = (values: number[]) => values.reduce((total, x) => total + x, 0)
const mean = (values: number[]) => sum(values) / values.length

function median(values: number[]) {
  const sorted = values.slice().sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

type History = Map<number, number> // Monday -> signed cases. Missing is different from zero.
type Weight = (date: number) => number

/** Learn the shape of a year independently of sales growth between years. */
function weeklyWeights(history: History): Weight | null {
  const dates = Array.from(history.keys())
  const firstYear = isoWeek(Math.min(...dates)).year
  const lastYear = isoWeek(Math.max(...dates)).year
  const profiles: number[][] = []

  for (let year = firstYear; year <= lastYear; year++) {
    const start = firstMonday(year)
    const end = firstMonday(year + 1)
    const weeks: number[] = []
    for (let day = start; day < end; day += 7) {
      const cases = history.get(day)
      if (cases === undefined) break
      weeks.push(Math.max(0, cases))
    }
    const length = (end - start) / 7
    if (weeks.length !== length || weeks.filter((x) => x > 0).length < 13) continue
    const average = mean(weeks)
    profiles.push(weeks.map((value) => value / average))
  }
  if (profiles.length < 2) return null

  // A one-off spike shouldn't become a yearly event. Require two years of
  // support for the direction, then temper the effect in small samples.
  function factor(index: number) {
    const sample = profiles.filter((row) => row.length > index).map((row) => row[index])
    const change = median(sample) - 1
    const support = sample.filter((x) => (x - 1) * change > 0).length
    return support < 2 ? 1 : 1 + (change * sample.length) / (sample.length + 2)
  }

  const weights = Array.from({ length: 52 }, (_, index) => factor(index))
  const scale = mean(weights)
  const hasWeek53 = profiles.filter((row) => row.length === 53).length >= 2
  weights.push(hasWeek53 ? factor(52) : (weights[51] + weights[0]) / 2)
  return (day) => weights[isoWeek(day).week - 1] / scale
}

/** With only weekly data, split each week's cases evenly across its dates
 * before comparing monthly rates. Longer months should not look busier. */
function monthlyWeights(history: History, today: number): Weight | null {
  const current = new Date(today * DAY).getUTCFullYear()
  const profiles: number[][] = []
  for (let year = current - 3; year < current; year++) {
    const months: number[] = Array(12).fill(0)
    const days: number[] = Array(12).fill(0)
    const start = Date.UTC(year, 0, 1) / DAY
    const end = Date.UTC(year + 1, 0, 1) / DAY
    for (let day = start; day < end; day++) {
      const cases = history.get(monday(day))
      if (cases === undefined) break
      const index = new Date(day * DAY).getUTCMonth()
      months[index] += cases / 7
      days[index]++
    }
    if (sum(days) !== end - start) continue
    const positive = months.map((cases) => Math.max(0, cases))
    const average = sum(positive) / sum(days)
    if (average > 0) profiles.push(positive.map((cases, i) => cases / days[i] / average))
  }
  if (!profiles.length) return null
  const weights = Array.from({ length: 12 }, (_, i) => (1 + mean(profiles.map((row) => row[i]))) / 2)
  return (day) => weights[new Date(day * DAY).getUTCMonth()]
}

/** The latest 13 complete weeks set the level. Older years set the shape. */
export function forecast(history: Week[], asOf: string): Forecast {
  const today = serial(asOf)
  const cutoff = monday(today)
  const known: History = new Map()
  for (const row of history) {
    const date = serial(row.start)
    if (date < cutoff && row.cases !== null && Number.isFinite(row.cases)) known.set(date, row.cases)
  }

  let recent = 0
  for (let week = 1; week <= 13; week++) {
    const cases = known.get(cutoff - week * 7)
    if (cases === undefined) {
      return { method: 'Unknown', recent: null, pace: null, next30: null, demand: () => null }
    }
    recent += cases
  }

  const weekly = weeklyWeights(known)
  const monthly = weekly ? null : monthlyWeights(known, today)
  const weight = weekly ?? monthly ?? (() => 1)
  const method = weekly ? 'Weekly' : monthly ? 'Monthly' : 'Flat'

  // Remove seasonality from the recent window before applying future factors.
  const observed = sum(Array.from({ length: 91 }, (_, i) => weight(cutoff - 1 - i)))
  const future = sum(Array.from({ length: 30 }, (_, i) => weight(today + 1 + i)))
  const net = Math.max(0, recent)
  const next30 = (net * future) / observed
  const demand = (day: number) => (net * weight(today + day)) / observed
  return { method, recent, next30, pace: (next30 * 7) / 30, demand }
}

// Remove only floating-point noise at an integer boundary, e.g. 14.000000000000002
// days. Whole-case display rounding has no place in the model.
function clean(value: number, scale = 1) {
  const integer = Math.round(value)
  const tolerance = 32 * Number.EPSILON * Math.max(1, Math.abs(value), Math.abs(scale))
  return Math.abs(value - integer) <= tolerance ? integer : value
}

function below(value: number | null, threshold: number | null) {
  return value !== null && threshold !== null && clean(value - threshold, threshold) < 0
}

/** A receipt on its ETA can protect that day and every later day, never a prior day. */
function sizeOrder(path: Point[], safety: number | null, eta: number, end: number): Order {
  const early = path.find((p) => p.day < eta && p.day <= end && below(p.balance, safety))?.day ?? null
  const unknown = { eta, end, early, quantity: null, low: null, lowDay: null }
  if (safety === null || eta > end) return unknown

  let low = Infinity
  let lowDay = eta
  for (let day = eta; day <= end; day++) {
    const { balance } = path[day]
    if (balance === null) return unknown
    if (balance < low) {
      low = balance
      lowDay = day
    }
  }
  const quantity = Math.ceil(Math.max(0, clean(safety - low, safety)))
  return { eta, end, early, low, lowDay, quantity }
}

function checkInputs(rules: Rules, horizon: number, arrival?: number) {
  const { lead, base, buffer, interval } = rules
  if (
    ![lead, base, buffer, interval].every(Number.isFinite) ||
    lead < 0 ||
    lead > 104 ||
    base < 0 ||
    base > 12 ||
    buffer < 0 ||
    buffer > 100 ||
    interval <= 0 ||
    interval > 104
  ) {
    throw new RangeError('Planning assumptions are outside their supported ranges.')
  }
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 26) {
    throw new RangeError('Choose 1 to 26 whole weeks.')
  }
  if (arrival !== undefined && (!Number.isInteger(arrival) || arrival < 0)) {
    throw new RangeError('Arrival must be a nonnegative day number.')
  }
}

/** All dates in a plan are offsets from the snapshot. The chart, alert dates
 * and both buying scenarios use this one daily path. */
export function plan(item: Item, asOf: string, rules: Rules, horizon: number, arrivalDay?: number): Plan {
  checkInputs(rules, horizon, arrivalDay)
  const model = forecast(item.history, asOf)
  const available = item.onHand === null || item.committed === null ? null : item.onHand - item.committed
  const safety = model.pace === null ? null : model.pace * (rules.lead + rules.base + rules.buffer / 100)
  const status =
    available === null
      ? 'Review'
      : available <= 0
        ? 'Stockout'
        : !model.pace
          ? 'Review'
          : below(available, safety)
            ? 'Low'
            : 'Healthy'

  const flags: string[] = []
  if (available === null) flags.push('Stock or commitments are missing.')
  if (model.recent === null) flags.push('The last 13 weeks are incomplete.')
  else if (model.recent <= 0) flags.push('No positive net sales in the last 13 weeks. Check for lost demand.')
  if (model.method === 'Flat') flags.push('Limited history. The model uses a flat sales rate.')

  const incoming = new Map<number, number>()
  for (const receipt of item.receipts) {
    const day = receipt.eta === null ? NaN : dayOf(asOf, receipt.eta)
    if (!Number.isInteger(day) || day < 0) {
      flags.push(receipt.id + (day < 0 ? ' is overdue.' : ' needs an arrival date.'))
    } else if (Number.isFinite(receipt.cases) && receipt.cases > 0) {
      incoming.set(day, (incoming.get(day) ?? 0) + receipt.cases)
    } else {
      flags.push(receipt.id + ' needs a valid open quantity.')
    }
  }

  const end = horizon * 7
  const eta = Math.ceil(clean(rules.lead * 7))
  const regularEnd = eta + Math.max(1, Math.ceil(clean(rules.interval * 7)))
  // Individual PO checks can look past the watchlist, up to 26 weeks.
  const arrivalsToCheck = Array.from(incoming.keys()).filter((day) => day <= 26 * 7)
  const lastDay = Math.max(end, regularEnd, ...arrivalsToCheck)
  const path: Point[] = []
  let totalDemand = 0
  let roundingError = 0
  let received = 0
  for (let day = 0; day <= lastDay; day++) {
    const arrivals = incoming.get(day) ?? 0
    received += arrivals
    const demand = day === 0 ? 0 : model.demand(day)
    if (demand !== null) {
      // Compensated summation keeps a long run of fractions from adding an
      // extra case when the final order is rounded up.
      const adjusted = demand - roundingError
      const total = totalDemand + adjusted
      roundingError = total - totalDemand - adjusted
      totalDemand = total
    }
    const baseline =
      available === null || demand === null ? null : clean(available - totalDemand, totalDemand)
    const balance = baseline === null ? null : clean(baseline + received, totalDemand)
    path.push({ day, baseline, balance, incoming: arrivals })
  }

  const window = path.slice(0, end + 1)
  return {
    forecast: model,
    available,
    safety,
    status,
    flags,
    path,
    baselineBreach: window.find((p) => below(p.baseline, safety))?.day ?? null,
    breach: window.find((p) => below(p.balance, safety))?.day ?? null,
    stockout: window.find((p) => p.balance !== null && p.balance <= 0)?.day ?? null,
    regular: sizeOrder(path, safety, eta, regularEnd),
    coverage: sizeOrder(path, safety, arrivalDay ?? eta, end),
  }
}
