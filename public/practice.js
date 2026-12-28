// Everything used here travels with the kit. Answers are kept only in memory.
const { records, asOf } = window.ridgeline
const exercises = [
  {
    title: 'Can the shipment wait?',
    tab: 'Trail Mug',
    time: '10 min',
    level: 'Beginner',
    task: 'A retailer wants to reserve mugs for a spring promotion. The supplier says the incoming order is big enough. Find out if it arrives soon enough.',
    prompt: 'Which date would you request from the supplier, and why?',
    hint: 'Subtract commitments first. Safety is pace × (2 + 1 + 0.10). Look for the first whole day when available cases minus day × pace ÷ 7 falls strictly below safety. Count the days before the receipt.',
    fields: [
      [
        'Available now',
        'cases',
        135,
        'Subtract commitments from on-hand cases. Future deliveries are separate.',
      ],
      ['Weekly pace', 'cases/wk', 20, 'Divide the 13-week total by 13.'],
      ['Safety target', 'cases', 62, 'The buffer is 10% of one week of pace.'],
      [
        'First day below target',
        'day no.',
        26,
        'Count April 6 as day 0. A balance equal to safety is still covered.',
      ],
      [
        'Days below target before delivery',
        'days',
        4,
        'Count the first day below target. The receipt counts on its arrival date.',
      ],
    ],
    answer:
      '150 − 15 = 135 cases available. The target is 20 × 3.1 = 62. Day 25 closes at 63.57, but day 26 closes at 60.71. Request delivery by May 2. The scheduled arrival on May 6 leaves four days below safety, even though the item never runs out in that interval.',
  },
  {
    title: 'Which receipts count?',
    tab: 'Ridge Lantern',
    time: '10 min',
    level: 'Beginner',
    task: 'The buyer is relying on every open purchase order. Check each date before you promise stock. Start with on hand less commitments. Count only deliveries dated from April 6 through April 20, inclusive.',
    prompt: 'Which two orders would you follow up on, and what would you ask?',
    hint: 'Exclude overdue and undated orders from the dated projection. For day 14, subtract two weeks of demand and add only valid arrivals through April 20.',
    fields: [
      [
        'Eligible through April 20',
        'cases',
        100,
        'An ETA before April 6 needs a new date. A blank date is unknown.',
      ],
      ['Excluded from the projection', 'cases', 65, 'Sum the overdue and undated lines.'],
      [
        'Closing balance on April 20',
        'cases',
        165,
        'Day 14 closes after two weeks of demand and all eligible deliveries through April 20.',
      ],
    ],
    answer:
      '105 − 20 = 85 available. Confirm receipt or a revised ETA for PO-4200 (40 overdue) and request a date for PO-4202 (25 undated). Only PO-4201 contributes 100 cases. The April 20 close is 85 − 20 + 100 = 165. The item starts below its 91-case target, so ask about earlier supply too.',
  },
  {
    title: 'How many cases should we order?',
    tab: 'Summit Daypack',
    time: '15 min',
    level: 'Intermediate',
    task: 'A new order can arrive on day 14. Compare buying through day 28 with buying through day 56. Both windows include the first and last day. Keep the forecast and safety target unrounded.',
    prompt:
      'Which quantity would you approve for a two-week buying cycle? What would the longer commitment cost?',
    hint: 'For each window, find the lowest balance without the new order. Subtract it from safety, then round any positive gap up to a whole case. A negative balance represents unmet demand. Multiply the extra cases by the cost per case.',
    fields: [
      ['Weekly pace', 'cases/wk', 12.5, 'Use the full 13-week total, including fractional cases.'],
      [
        'Exact safety target',
        'cases',
        38.75,
        'Keep the fractional weekly pace through the safety calculation.',
      ],
      ['Order for days 14–28', 'cases', 27, 'The lowest balance occurs on day 28. Round the gap up, once.'],
      [
        'Order for days 14–56',
        'cases',
        77,
        'Subtract all 56 days of demand from opening stock, including days before arrival.',
      ],
    ],
    answer:
      '72 − 10 = 62 available. The target is 12.5 × 3.1 = 38.75. Day 28 closes at 12, so order 27 cases for $3,240. Day 56 would reach −38, requiring 77 cases for $9,240. The extra $6,000 buys longer coverage. Use 27 if the next two-week buying cycle is reliable.',
  },
  {
    title: 'Can the buyer trust this report?',
    tab: 'Data audit',
    time: '15 min',
    level: 'Intermediate',
    task: 'Four products look unusual. Before anyone changes the buying plan, distinguish missing data, an observed zero, a return and a short history. Use only the 13 Mondays shown below.',
    prompt: 'Which items need a data check? Where would you investigate a demand problem instead?',
    hint: 'Count numeric quantities, including zero. A blank has no reported quantity. No row means the week is absent altogether. Keep returns negative when adding net sales.',
    fields: [
      ['HL-280 · Known quantities', 'weeks', 12, 'Count observations with a number, not simply all rows.'],
      ['WS-580 · Measured zeros', 'weeks', 13, 'A recorded zero is still a measured week.'],
      ['NV-820 · Signed net movement', 'cases', 84.5, 'Include the negative entry on March 16.'],
      [
        'TB-780 · Absent Mondays',
        'weeks',
        6,
        'Compare the 13 expected dates with the dates present for this SKU.',
      ],
    ],
    answer:
      'HL-280 has 12 known weeks. Check the March 2 load. WS-580 has 13 measured zeros. Ask whether stock was available to sell. NV-820 totals 84.5 cases after a return of 1.5 cases. TB-780 has seven records and six absent Mondays. Check the launch date before forecasting. Only WS-580 and NV-820 have full numeric coverage.',
  },
]
const state = exercises.map(({ fields }) => ({
  values: fields.map(() => ''),
  note: '',
  checked: false,
  reveal: false,
}))
let index = 0
const $ = (selector) => document.querySelector(selector)
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const date = (iso) => dateFormat.format(new Date(iso))
const show = (n) => (n === null ? 'Blank' : Number(n.toFixed(6)).toString())
const same = (answer, target) => answer.trim() !== '' && Math.abs(Number(answer) - target) < 0.000001
const solved = (i) => state[i].checked && exercises[i].fields.every((f, j) => same(state[i].values[j], f[2]))

function table(headers, rows) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + h + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + row.map((value) => '<td>' + value + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>'
  )
}
function evidence() {
  if (index === 3) {
    const audit = records.slice(3)
    const weeks = records[0].history.map(({ start }) => [
      date(start),
      ...audit.map((item) => {
        const row = item.history.find((w) => w.start === start)
        return row ? show(row.cases) : 'No row'
      }),
    ])
    return '<h3>Net cases by week starting</h3>' + table(['Monday', ...audit.map((i) => i.sku)], weeks)
  }
  const item = records[index]
  const history = item.history
  const total = history.reduce((sum, w) => sum + w.cases, 0)
  return `<div class="facts">
    <div>On hand<b>${item.onHand}</b></div>
    <div>Committed<b>${item.committed}</b></div>
    <div>13-week sales<b>${total}</b></div>
    <div>Case cost<b>$${item.cost}</b></div>
  </div>
  <h3>Open purchase orders</h3>
  ${
    item.receipts.length
      ? table(
          ['Order', 'Arrival', 'Cases'],
          item.receipts.map((r) => [r.id, r.eta ? date(r.eta) : 'Undated', r.cases]),
        )
      : '<p class="empty">No open receipts for this item.</p>'
  }
  <p class="rule"><b>Planning rules</b> · ${item.source}, ${item.source === 'Domestic' ? 2 : 8} weeks of lead time. Add one base week and 10% of one week’s pace for safety.</p>
  <p>Sales are steady. Divide the 13-week total by 13 for weekly pace. April 6 is day 0. Starting on day 1, subtract pace ÷ 7 each day. Include deliveries on their arrival date.</p>
  <details><summary>Check the 13 weekly sales records</summary>
    ${table(
      ['Monday', 'Net cases'],
      history.map((w) => [date(w.start), show(w.cases)]),
    )}
  </details>`
}
function progress() {
  const count = exercises.filter((_, i) => solved(i)).length
  $('#progress').textContent = count + ' of 4 cases solved'
  $('progress').value = count
  document.querySelectorAll('nav button').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(index === i))
    button.querySelector('span').textContent = solved(i) ? '✓' : '0' + (i + 1)
  })
}
function check() {
  const task = exercises[index]
  const current = state[index]
  task.fields.forEach(([, , answer, tip], j) => {
    const feedback = $('#tip' + j)
    const correct = same(current.values[j], answer)
    feedback.textContent = !current.checked ? '' : correct ? 'Correct' : tip
    feedback.className = correct ? 'ok' : 'retry'
    $('#q' + j).setAttribute('aria-invalid', String(current.checked && !correct))
  })
  const correct = solved(index)
  $('#result').hidden = !current.checked
  $('#verdict').textContent = correct
    ? 'All calculations are correct.'
    : 'Review the highlighted steps and try again.'
  $('#result').className = correct ? 'success' : 'warn'
  $('#reveal').hidden = correct || current.reveal
  $('#answer').hidden = !(correct || current.reveal)
  $('#answer').textContent = task.answer
  $('#next').hidden = !correct
  progress()
}
function render() {
  const task = exercises[index]
  const current = state[index]
  $('#case').innerHTML = `
    <section class="brief">
      <div class="meta">Case 0${index + 1} &nbsp; / &nbsp; ${task.level} &nbsp; / &nbsp; ${task.time}</div>
      <h2>${task.title}</h2><p>${task.task}</p>
      ${index < 3 ? '<h3>' + records[index].name + ' · ' + records[index].sku + ' · Cases</h3>' : ''}
      ${evidence()}
    </section>
    <section class="entry">
      <h2>Your analysis</h2>
      <form>
      ${task.fields
        .map(
          ([label, unit], j) => `<label for="q${j}">${label}
        <span class="input"><input id="q${j}" type="number" inputmode="decimal" step="any" aria-describedby="tip${j}"><span>${unit}</span></span>
        <small id="tip${j}"></small></label>`,
        )
        .join('')}
      <details><summary>Give me a hint</summary><p>${task.hint}</p></details>
      <label class="memo">${task.prompt}<textarea rows="3" placeholder="Write a recommendation for the buyer…"></textarea></label>
      <button class="check" type="submit">Check my numbers</button>
      </form>
      <div id="result" role="status" hidden>
        <strong id="verdict"></strong><p id="answer" hidden></p>
        <button class="text" id="reveal" hidden>Show worked solution</button>
        <button class="text" id="next" hidden>${index === 3 ? 'Save my work ↓' : 'Next case →'}</button>
      </div>
    </section>`
  task.fields.forEach((_, j) => {
    const field = $('#q' + j)
    field.value = current.values[j]
    field.oninput = () => {
      current.values[j] = field.value
      current.checked = false
      current.reveal = false
      check()
    }
  })
  $('textarea').value = current.note
  $('textarea').oninput = (event) => {
    current.note = event.target.value
  }
  $('form').onsubmit = (event) => {
    event.preventDefault()
    current.checked = true
    check()
    $('#result').scrollIntoView({ block: 'nearest' })
  }
  $('#reveal').onclick = () => {
    current.reveal = true
    check()
    $('#result').scrollIntoView({ block: 'nearest' })
  }
  $('#next').onclick = () => (index === 3 ? saveWork() : openCase(index + 1))
  check()
}
function openCase(i) {
  index = i
  render()
  $('nav').scrollIntoView({ block: 'start' })
  document.querySelectorAll('nav button')[i].focus({ preventScroll: true })
}
function saveWork() {
  const lines = ['RIDGELINE    /    Buying meeting    /    ' + asOf, '']
  exercises.forEach((task, i) => {
    const current = state[i]
    lines.push(
      task.title,
      solved(i) ? 'Numbers checked' : current.checked ? 'Review calculations' : 'Unchecked',
    )
    task.fields.forEach(([label, unit], j) =>
      lines.push(label + '    ' + (current.values[j] || '—') + ' ' + unit),
    )
    lines.push(task.prompt, current.note || 'No recommendation yet.', '')
  })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }))
  a.download = 'Ridgeline-my-decisions.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('nav').innerHTML = exercises.map((task) => '<button><span></span>' + task.tab + '</button>').join('')
document.querySelectorAll('nav button').forEach((button, i) => (button.onclick = () => openCase(i)))
$('#export').onclick = saveWork
if (location.protocol === 'file:') $('.online').hidden = true
render()
