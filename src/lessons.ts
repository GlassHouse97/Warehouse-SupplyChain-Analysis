import { asOf, items } from './dataset'
import { dayOf, plan } from './model'
import { resolve } from './rules'
import type { Item } from './types'
import { date, day, esc, exact, icon, identity, repo, unit, whole } from './ui'

// Use the same calculations as the watchlist. A learner can change their
// planning rules elsewhere without changing the answers mid-exercise.
function example(sku: string) {
  const item = items.find((row) => row.sku === sku)!
  const rules = resolve(item, {})
  return { item, rules, ...plan(item, asOf, rules, 8) }
}

const mug = example('TM-100')
const compass = example('NV-840')
const lantern = example('LT-210')
const pack = example('PK-320')
const delivery = mug.item.receipts[0]
const eta = dayOf(asOf, delivery.eta!)
const breach = mug.breach!
const order = pack.regular
const recent = compass.forecast.recent!
const next30 = compass.forecast.next30!

interface Lesson {
  name: string
  item: Item
  context: string
  facts: [string, string][]
  question: string
  choices: [string, string, string]
  answer: number
  explanation: string
  reading: [string, string]
}

export const course: Lesson[] = [
  {
    name: 'Availability',
    item: mug.item,
    context:
      'A retailer wants an immediate shipment. Some of the stock on the shelf already belongs to other orders.',
    facts: [
      ['On hand', unit(mug.item.onHand)],
      ['Committed', unit(mug.item.committed)],
      [`Due ${date(delivery.eta)}`, unit(delivery.cases)],
    ],
    question: 'How many cases can you offer today?',
    choices: [unit(mug.item.onHand), unit(mug.available), unit(mug.available! + delivery.cases)],
    answer: 1,
    explanation: `${whole(mug.item.onHand)} on hand − ${whole(mug.item.committed)} committed = ${unit(mug.available)} available. The ${delivery.cases} incoming cases can help once they arrive. Counting them today could leave a customer short.`,
    reading: ['Check the source tables', 'docs/data-model.md'],
  },
  {
    name: 'Weekly pace',
    item: compass.item,
    context:
      'Compass sales tend to rise in spring. The forecast adjusts the recent sales rate for patterns that repeat across years. Convert 30 days of forecast demand to a seven-day pace.',
    facts: [
      ['Last 13 full weeks', unit(recent)],
      ['30-day forecast', `${next30.toFixed(2)} cases`],
      ['Forecast method', 'Weekly seasonality'],
    ],
    question: 'What weekly pace should the buyer expect, rounded to whole cases?',
    choices: [unit(recent / 13), unit(next30), unit(compass.forecast.pace)],
    answer: 2,
    explanation: `${next30.toFixed(2)} × 7 ÷ 30 ≈ ${compass.forecast.pace!.toFixed(2)} cases per week. The recent average of ${exact(recent)} ÷ 13 ≈ ${(recent / 13).toFixed(2)} misses the expected spring lift. Keep the full forecast precision for safety calculations.`,
    reading: ['Read the forecast code', 'src/model.ts'],
  },
  {
    name: 'Safety stock',
    item: lantern.item,
    context: `This imported lantern takes ${lantern.rules.lead} weeks to arrive. The buyer wants stock for the lead time plus one base week and a buffer equal to ${lantern.rules.buffer}% of one week’s pace.`,
    facts: [
      ['Pace per week', unit(lantern.forecast.pace)],
      ['Lead + base', `${lantern.rules.lead} + ${lantern.rules.base} weeks`],
      ['Available now', unit(lantern.available)],
    ],
    question: 'What safety target should you compare with available stock?',
    choices: [unit(lantern.safety), '90 cases', '99 cases'],
    answer: 0,
    explanation: `${exact(lantern.forecast.pace)} × (${lantern.rules.lead} + ${lantern.rules.base} + 0.10) = ${unit(lantern.safety)}. The buffer adds one case. Applying 10% to all nine weeks would add nine. The buyer is already ${unit(lantern.safety! - lantern.available!)} below target.`,
    reading: ['See how rules resolve', 'src/rules.ts'],
  },
  {
    name: 'Receipt timing',
    item: mug.item,
    context: `Purchase order ${delivery.id} will bring the mug supply back above target on its arrival date. Count each day that closes below the target before then.`,
    facts: [
      ['Safety target', unit(mug.safety)],
      ['First below safety', day(breach)],
      [`${delivery.cases} cases due`, day(eta)],
    ],
    question: 'If the shipment arrives on time, how long will the gap last?',
    choices: ['0 days', `${eta - breach} days`, `${eta - breach + 1} days`],
    answer: 1,
    explanation: `${day(breach)} through ${day(eta - 1)} gives ${eta - breach} days below safety. The delivery counts on ${day(eta)}, lifting that day’s balance from ${whole(mug.path[eta].baseline)} to ${unit(mug.path[eta].balance)}. Ask whether the supplier can deliver by ${day(breach)}.`,
    reading: ['Trace the daily projection', 'src/model.ts'],
  },
  {
    name: 'Order size',
    item: pack.item,
    context: `A new purchase order can arrive ${day(order.eta)}. Size it for one regular ordering cycle through ${day(order.end)}. The supplier ships whole cases. Use the lowest projected balance in this interval.`,
    facts: [
      ['Exact safety target', `${exact(pack.safety)} cases`],
      [`Low on ${day(order.lowDay)}`, unit(order.low)],
      ['Order interval', `${pack.rules.interval} weeks`],
    ],
    question: 'What is the smallest order that keeps stock at or above safety?',
    choices: [
      unit(Math.floor(pack.safety! - order.low!)),
      unit(pack.coverage.quantity),
      unit(order.quantity),
    ],
    answer: 2,
    explanation: `${exact(pack.safety)} − ${exact(order.low)} = ${exact(pack.safety! - order.low!)} cases. Round up to ${unit(order.quantity)} so the low reaches ${unit(order.low! + order.quantity!)}. The ${whole(pack.coverage.quantity)}-case estimate covers the full eight-week window, a longer commitment.`,
    reading: ['Build your own spreadsheet', 'docs/build-your-own.md'],
  },
]

export function lessons(index: number, done: number[], choice: number | null): string {
  const lesson = course[index]
  const correct = choice === lesson.answer
  const last = index === course.length - 1
  const completed = course.filter((_, i) => done.includes(i)).length
  const next = last
    ? Math.max(
        0,
        course.findIndex((_, i) => !done.includes(i) && i !== index),
      )
    : index + 1
  const tabs = course
    .map(
      (step, i) => `
    <button type="button" data-lesson="${i}" ${i === index ? 'class="active" aria-current="step"' : ''}
      ${done.includes(i) ? 'aria-label="' + step.name + ', completed"' : ''}>
      ${done.includes(i) ? icon('CircleCheck', 15) : i + 1} ${step.name}
    </button>`,
    )
    .join('')
  const facts = lesson.facts
    .map(([key, value]) => `<div><dt class="muted">${esc(key)}</dt><dd>${esc(value)}</dd></div>`)
    .join('')
  const choices = lesson.choices
    .map(
      (text, i) => `
    <button type="button" class="btn" data-choice="${i}" aria-pressed="${choice === i}">
      ${choice === i ? icon(correct ? 'CircleCheck' : 'CircleAlert') : ''}${esc(text)}
    </button>`,
    )
    .join('')
  const feedback =
    choice === null
      ? ''
      : `
    <div class="note ${correct ? 'good' : 'warn'}" role="status">
      <div><strong>${correct ? 'Correct.' : 'Try again.'}</strong> ${esc(lesson.explanation)}</div>
    </div>`
  const [link, path] = lesson.reading
  return `<div class="stack">
    <nav class="tabs lesson-tabs" aria-label="Lessons">${tabs}</nav>
    <section class="panel pad stack" aria-labelledby="lesson-question">
      <div class="split">
        <span class="eyebrow">Lesson ${index + 1} of ${course.length} · ${completed} complete</span>
        <span class="muted">Default rules · 8 weeks · ${date(asOf)}, ${asOf.slice(0, 4)}</span>
      </div>
      ${identity(lesson.item)}
      <p>${esc(lesson.context)}</p>
      <dl class="lesson-facts">${facts}</dl>
      <h2 id="lesson-question">${esc(lesson.question)}</h2>
      <div class="lesson-choices" role="group" aria-labelledby="lesson-question">${choices}</div>
      ${feedback}
      ${last && correct ? '<p><strong>Put it to work.</strong> Use the spreadsheet exercise below to size a repair kit order. Check whether moving its delivery date can prevent a shortage without buying more.</p>' : ''}
      <div class="split">
        <button type="button" class="btn" data-inspect="${esc(lesson.item.sku)}">${icon('Database')} Inspect raw data</button>
        <a class="btn" href="${repo}/blob/main/${path}" target="_blank" rel="noopener noreferrer">${link} ${icon('ArrowUpRight')}</a>
        ${correct ? `<button type="button" class="btn primary" data-lesson="${next}">${last ? 'Review ' + course[next].name.toLowerCase() : 'Next lesson'} ${icon('ArrowRight')}</button>` : ''}
      </div>
    </section>
  </div>`
}
