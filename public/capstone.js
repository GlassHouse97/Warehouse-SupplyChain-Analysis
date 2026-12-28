// The challenge always starts from the exercise data, never the buyer's working draft.
const scenario = window.capstoneData
const { products } = scenario
const { evaluate, emptyPlan, pending, validQuantity, orderCsv } = window.RidgelineBudget
const original = evaluate(scenario, emptyPlan(scenario), true)
const baseline = evaluate(scenario, emptyPlan(scenario))
const $ = (s) => document.querySelector(s)
const money = (cents) =>
  (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  })
const cases = (n) => Math.round(n).toLocaleString('en-US')
const precise = (n) => Number(n.toFixed(4)).toString()
const short = (iso) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const when = (day) => (day === null ? 'None' : short(products[0].path[day].stock_date))
const fields = ['priorities', 'tradeoff', 'followup']
const explanations = [
  'Purchasing priorities',
  'Trade-offs and alternatives',
  'Remaining risks and next steps',
]
const key = 'ridgeline.capstone.2026-04-06.v1'
const offline = location.protocol === 'file:'
let expanded = null
let pinned = null
let current = null

if (offline) {
  $('#kit').hidden = true
  $('#cases').href = $('#home').href = 'START-HERE.html'
  $('#workbook').href = 'Ridgeline-Capstone.xlsx'
  $('#guide').href = 'capstone.md'
}

const productName = (sku) => products.find((p) => p.sku === sku).name
$('#notices').innerHTML = scenario.delays
  .map(
    (change) =>
      `<div><div class="delay-title"><b>${change.vendor}</b><span>${change.id}</span>
    <strong><s>${short(change.from)}</s> → ${short(change.to)}</strong></div>
    <p>${change.lines.map((l) => l.cases + ' cases of ' + productName(l.sku)).join(' · ')}
    ${change.to > products[0].path.at(-1).stock_date ? ' · Beyond June 1' : ''}</p></div>`,
  )
  .join('')

// Keep the table inputs mounted on every edit so a learner can type or tab across rows.
$('#board').innerHTML =
  `<div class="titles order-row" aria-hidden="true">
    <span>Product</span><span>Available</span><span>First stockout</span><span>Delivery</span>
    <span>Cost / case</span><span>Buy cases</span><span>Spend</span><span>Stockout days</span></div>` +
  products
    .map(
      (p, i) => `
  <article class="line" aria-label="${p.name}" id="row${i}">
    <div class="order-row">
      <button class="item" aria-expanded="false" aria-controls="detail${i}" data-item="${i}"><span class="arrow" aria-hidden="true">›</span><span>${p.name}<small>${p.sku}</small></span></button>
      <div class="num" data-title="Available">${cases(p.available)}</div>
      <div data-title="First stockout" class="first"></div>
      <label data-title="Delivery"><select aria-label="Delivery for ${p.name}" id="speed${i}">
        <option value="regular">Regular</option><option value="express">Express</option></select></label>
      <div class="num price" data-title="Cost / case"></div>
      <label data-title="Buy cases"><input aria-label="Cases for ${p.name}" autocomplete="off" inputmode="numeric" id="qty${i}" value="0"></label>
      <div data-title="Spend" class="num spend"></div>
      <div data-title="Stockout days" class="risk"></div>
    </div>
    <div id="detail${i}" class="detail" hidden></div>
  </article>`,
    )
    .join('')

function read() {
  return {
    orders: products.map((_, i) => {
      const raw = $('#qty' + i).value.trim()
      const quantity = /^\d+$/.test(raw) ? Number(raw) : NaN
      return { quantity, mode: $('#speed' + i).value }
    }),
    notes: fields.map((id) => $('#' + id).value),
  }
}
function valid(snapshot) {
  return (
    snapshot &&
    Array.isArray(snapshot.orders) &&
    snapshot.orders.length === products.length &&
    snapshot.orders.every((o) => o && validQuantity(o.quantity) && ['regular', 'express'].includes(o.mode)) &&
    Array.isArray(snapshot.notes) &&
    snapshot.notes.length === 3 &&
    snapshot.notes.every((n) => typeof n === 'string' && n.length <= 2000)
  )
}
function apply(snapshot) {
  snapshot.orders.forEach((o, i) => {
    $('#qty' + i).value = o.quantity
    $('#speed' + i).value = o.mode
  })
  fields.forEach((id, j) => ($('#' + id).value = snapshot.notes[j]))
}
function restore() {
  try {
    const previous = JSON.parse(localStorage.getItem(key))
    if (valid(previous?.working)) apply(previous.working)
    if (valid(previous?.pinned) && evaluate(scenario, previous.pinned.orders).left >= 0)
      pinned = previous.pinned
  } catch {
    /* File previews and private windows can disallow storage. */
  }
}
function persist() {
  try {
    const working = read()
    if (!valid(working)) {
      $('#storage').textContent = 'Fix the highlighted quantity to save this edit.'
      return
    }
    localStorage.setItem(key, JSON.stringify({ working, pinned }))
    $('#storage').textContent = 'Draft saved in this browser.'
  } catch {
    $('#storage').textContent = 'Storage is unavailable. Download before closing.'
  }
}

function summary() {
  const plan = current
  const bad = plan?.left < 0
  const limit = scenario.budget * 100
  const percent = plan ? Math.min(100, (100 * plan.spend) / limit) : 0
  $('#summary').innerHTML = `
    <div class="budget ${bad ? 'bad' : ''}"><span>${bad ? 'Over budget' : 'Budget left'}</span>
    <b>${plan ? money(Math.abs(plan.left)) : '—'}</b>
    <div class="meter"><i style="width:${percent}%"></i></div>
    <small>${plan ? money(plan.spend) + ' of ' + money(limit) + ' allocated' : 'Check your entries'}</small></div>
    <div><span>Stockout days</span><b>${plan?.zeroDays ?? '—'}</b>
    <small>${plan ? baseline.zeroDays - plan.zeroDays + ' avoided · ' + plan.atRisk + (plan.atRisk === 1 ? ' item' : ' items') + ' at risk' : 'Across all items'}</small></div>
    <div><span>Days below safety</span><b>${plan?.gapDays ?? '—'}</b>
    <small>${plan ? baseline.gapDays - plan.gapDays + ' avoided' : 'Across all items'} · Includes stockouts</small></div>
    <div><span>June 1 surplus</span><b>${plan ? money(Math.round(plan.surplusValue * 100)) : '—'}</b>
    <small>${plan ? cases(plan.surplus) + ' cases above safety at cost' : 'Above safety at cost'}</small></div>`
  const warning = $('#alert')
  const running = $('#running')
  running.classList.toggle('warning', !plan || bad)
  running.textContent = !plan
    ? 'Enter whole cases or 0 to defer'
    : money(Math.abs(plan.left)) +
      (bad ? ' over budget' : ' left') +
      '  ·  ' +
      plan.zeroDays +
      ' stockout days'
  warning.hidden = !!plan && !bad
  warning.textContent = !plan
    ? 'Use nonnegative whole cases on every line. Enter 0 to defer an item.'
    : bad
      ? 'Reduce the order by at least ' + money(-plan.left) + ' before saving a comparison or exporting.'
      : ''
}

function renderLine(i, order) {
  const row = $('#row' + i)
  const p = products[i]
  const line = current?.lines[i]
  const base = baseline.lines[i]
  const express = order.mode === 'express'
  $('#qty' + i).setAttribute('aria-invalid', String(!validQuantity(order.quantity)))
  row.classList.toggle('funded', !!line?.quantity)
  row.querySelector('.price').textContent = money(
    line?.price ?? Math.round(p.case_cost * 100 * (express ? 1 + scenario.premium : 1)),
  )
  row.querySelector('.spend').textContent = line ? money(line.spend) : '—'
  const first = row.querySelector('.first')
  first.textContent = line ? when(line.first) : '—'
  first.classList.toggle('early', !!line?.before)
  if (line?.before) first.innerHTML += '<small>Before arrival</small>'
  row.querySelector('.risk').innerHTML = !line
    ? '—'
    : `<div class="risk-note"><b>${line.zeroDays}</b>
    ${line.zeroDays < base.zeroDays ? '<span>−' + (base.zeroDays - line.zeroDays) + '</span>' : ''}</div>
    <div class="meter"><i style="width:${(100 * line.zeroDays) / scenario.days}%"></i></div>`
  if (expanded === i) inspect(i)
}

// Hold everything except this product's delivery method fixed.
function deliveryTradeoff(i) {
  const line = current.lines[i]
  if (!line.quantity) return ''
  const alternative = read().orders
  alternative[i].mode = line.mode === 'express' ? 'regular' : 'express'
  const other = evaluate(scenario, alternative).lines[i]
  const [regular, express] = line.mode === 'express' ? [other, line] : [line, other]
  const saved = regular.zeroDays - express.zeroDays
  const cost = saved ? ' (' + money(express.premium / saved) + ' per day avoided)' : ''
  return `<p class="speed-check"><b>Is Express worth it?</b> At this quantity, Express costs ${money(express.premium)} more and avoids ${saved} stockout ${saved === 1 ? 'day' : 'days'}${cost} compared with Regular.</p>`
}

// Date, quantity and line prices below use trusted, generated data only.
function inspect(i) {
  const panel = $('#detail' + i)
  const p = products[i]
  const line = current?.lines[i]
  const detailsOpen = panel.querySelector('details')?.open
  if (!line) {
    panel.textContent = 'Correct the highlighted quantity to refresh the projection.'
    return
  }
  const receipts = p.receipts.map(
    (r) =>
      r.id + ' · ' + r.cases + ' on ' + short(r.eta) + (r.day > scenario.days ? ' (outside window)' : ''),
  )
  const colors = ['#999eac', '#d17a3b', '#117351']
  const lines = [original.lines[i].path, baseline.lines[i].path, line.path]
  const low = Math.min(0, ...lines.flat())
  const high = Math.max(p.safety, ...lines.flat())
  const y = (n) => ((high - n) / (high - low)) * 100
  const table = p.path
    .map(
      (d) => `<tr><td>${short(d.stock_date)}</td><td>${precise(d.demand)}</td>
    <td>${d.original_incoming}</td><td>${d.revised_incoming}</td>
    <td>${d.day === line.arrival ? line.quantity : 0}</td><td>${precise(d.revised_close)}</td>
    <td>${precise(line.path[d.day])}</td></tr>`,
    )
    .join('')
  panel.innerHTML = `<div class="inspect">
    <div><h3>${p.vendor} · ${p.name}</h3><p>${p.note}</p>
    <p>Weekly pace <b>${precise(p.pace)}</b> · Safety <b>${precise(p.safety)}</b> cases</p>
    <p>Existing orders<br>${receipts.join('<br>') || 'None'}</p>
    <p>${line.quantity ? `${line.quantity} new cases on ${when(line.arrival)} · ${money(line.premium)} express fee` : 'No new cases ordered.'}</p>
    ${line.before ? `<p class="bad">${line.before} stockout days occur before your delivery. Adding cases to that delivery cannot recover them.</p>` : ''}
    ${deliveryTradeoff(i)}</div>
    <div><div class="legend"><span>Original dates</span><span>After delays</span><span>Your plan</span></div>
    <div class="chart">
      <svg role="img" aria-label="Daily closing balance comparison, detailed values in table below" viewBox="0 0 560 100" preserveAspectRatio="none">
        <rect x="0" width="560" y="${y(0)}" height="${100 - y(0)}" fill="#fae6de"/>
        ${lines.map((values, j) => `<polyline vector-effect="non-scaling-stroke" stroke-width="${j === 2 ? 2.5 : 2}" stroke="${colors[j]}" fill="none" points="${values.map((n, d) => d * 10 + ',' + y(n)).join(' ')}" ${j === 0 ? 'stroke-dasharray="4 4"' : ''}/>`).join('')}
      </svg>
      <span class="zero" style="top:${y(0)}%"><span>0</span></span><span class="target" style="top:${y(p.safety)}%"><span>Safety</span></span>
      ${line.quantity ? `<i class="marker" style="left:${(100 * line.arrival) / scenario.days}%"></i>` : ''}
    </div>
    <div class="axis"><span>Apr 6</span><span>Apr 20</span><span>May 4</span><span>May 18</span><span>Jun 1</span></div>
    <p>Stockout days &nbsp; ${original.lines[i].zeroDays} original → ${baseline.lines[i].zeroDays} after delays → <b>${line.zeroDays} planned</b></p>
    <p>June 1 close <b>${precise(line.end)}</b> · Surplus <b>${precise(line.surplus)}</b> cases</p></div>
    </div>
    <details ${detailsOpen ? 'open' : ''}><summary>Daily calculation · 57 dates</summary>
      <p>Balances show up to four decimals. Negative balances carry forward unmet demand. The vertical line marks your delivery.</p>
      <div class="scroll"><table><thead><tr><th>Date</th><th>Demand</th><th>Original PO</th><th>Revised PO</th><th>New buy</th><th>Without buy</th><th>Your close</th></tr></thead><tbody>${table}</tbody></table></div>
    </details>`
}

function describe(plan) {
  return (
    money(plan.spend) +
    ' spent · ' +
    plan.zeroDays +
    ' stockout days · ' +
    plan.gapDays +
    ' days below safety · ' +
    money(Math.round(plan.surplusValue * 100)) +
    ' surplus'
  )
}
function compare() {
  const section = $('#compare')
  section.hidden = !pinned
  if (!pinned) return
  const other = evaluate(scenario, pinned.orders)
  section.innerHTML = `<div class="split pad"><div><h2>Compare allocations</h2><p>Switch plans to edit your saved version. Your current draft and notes take its place.</p></div>
    <div class="actions"><button class="link" id="discard">Remove comparison</button><button class="btn" id="swap" ${!current || current.left < 0 ? 'disabled' : ''}>Switch plans ⇄</button></div></div>
    <div class="scroll"><table><thead><tr><th>Scenario</th><th>Spend</th><th>Items at risk</th><th>Stockout days</th><th>Days below safety</th><th>June 1 surplus</th></tr></thead>
    <tbody>${[
      [original, 'Original dates'],
      [baseline, 'After delays'],
      [other, 'Saved plan'],
      [current, 'Current plan'],
    ]
      .map(([p, title]) =>
        p
          ? `<tr><td>${title}</td><td>${money(p.spend)}</td><td>${p.atRisk}</td><td>${p.zeroDays}</td><td>${p.gapDays}</td><td>${money(Math.round(p.surplusValue * 100))}</td></tr>`
          : '',
      )
      .join('')}</tbody></table></div>
    <div class="pad saved-list"><b>Saved quantities</b> · ${
      other.lines
        .filter((l) => l.quantity)
        .map((l) => l.sku + ' × ' + l.quantity + (l.mode === 'express' ? ' express' : ''))
        .join(' · ') || 'No purchase'
    }</div>`
  $('#swap').onclick = () => {
    const active = read()
    apply(pinned)
    pinned = active
    update()
  }
  $('#discard').onclick = () =>
    confirmChange('Remove saved plan?', 'Your current quantities and notes will stay in place.', () => {
      pinned = null
      update()
    })
}

function updateMemo() {
  const issue = pending(current, read().notes)
  $('#ready').textContent = issue || 'Ready to download. Review your notes before sharing.'
  $('#csv').disabled = !current || current.left < 0 || !current.cases
  $('#report').disabled = !!issue
  $('#debrief').hidden = !!issue
}
function update() {
  const snapshot = read()
  current = valid(snapshot) ? evaluate(scenario, snapshot.orders) : null
  summary()
  snapshot.orders.forEach((order, i) => renderLine(i, order))
  $('#save').disabled = !current || current.left < 0 || !current.cases
  $('#save').textContent = pinned ? 'Replace saved plan' : 'Save for comparison'
  $('#evidence').innerHTML = current
    ? `<b>${current.cases} cases · ${money(current.spend)} spent · ${money(current.premium)} in express fees</b>
    <p>${baseline.zeroDays - current.zeroDays} stockout days avoided. ${current.before} stockout days occur before funded deliveries.
    ${
      current.atRisk
        ? 'First remaining stockouts by item — ' +
          current.lines
            .filter((l) => l.first !== null)
            .map((l) => l.sku + ' on ' + when(l.first))
            .join(' · ') +
          '.'
        : 'No remaining stockouts.'
    }</p>`
    : 'Correct the order quantities to update your evidence.'
  compare()
  updateMemo()
  persist()
}
function memo() {
  const plan = current
  const lines = [
    'RIDGELINE    /    PURCHASING RECOMMENDATION    /    APRIL 6, 2026',
    'Pinecrest Outfitters   •   Fictional eight-week exercise   •   Ends June 1',
    '',
    'Requested approval    ' + money(plan.spend) + ' of $25,000',
    'Remaining budget      ' + money(plan.left),
    'Express fees included ' + money(plan.premium),
    '',
    'ORIGINAL SCHEDULE    ' + describe(original),
    'REVISED SCHEDULE     ' + describe(baseline),
    'RECOMMENDATION       ' + describe(plan),
    pinned ? 'ALTERNATIVE          ' + describe(evaluate(scenario, pinned.orders)) : '',
    '',
    'STOCKOUTS    ' +
      (baseline.zeroDays - plan.zeroDays) +
      ' item-days avoided, ' +
      plan.atRisk +
      (plan.atRisk === 1 ? ' item' : ' items') +
      ' still at risk.',
    'Counted on 56 future closes. Days below safety include stockouts. Surplus is valued at standard case cost.',
    '',
    'SUPPLIER CHANGES',
    ...scenario.delays.map(
      (d) =>
        d.vendor +
        ' ' +
        d.id +
        '    ' +
        short(d.from) +
        ' to ' +
        short(d.to) +
        '    ' +
        d.lines.map((l) => l.sku + ' × ' + l.cases).join(', '),
    ),
    '',
    'ORDERS AND DEFERRALS',
  ]
  plan.lines.forEach((line, i) => {
    lines.push(
      line.sku +
        '  ' +
        products[i].name +
        '  |  ' +
        (line.quantity
          ? `${line.quantity} cases, ${line.mode} on ${when(line.arrival)}, ${money(line.spend)}`
          : 'Defer'),
      '  Stockout days ' +
        baseline.lines[i].zeroDays +
        ' → ' +
        line.zeroDays +
        '. First ' +
        when(line.first) +
        '. Below safety ' +
        line.gapDays +
        ' days. June 1 balance ' +
        precise(line.end) +
        ' cases.',
    )
  })
  if (pinned)
    lines.push(
      '',
      'ALTERNATIVE ORDER',
      ...evaluate(scenario, pinned.orders).lines.map(
        (l) => l.sku + '    ' + (l.quantity ? l.quantity + ' ' + l.mode : 'Defer'),
      ),
    )
  read().notes.forEach((note, i) => lines.push('', explanations[i].toUpperCase(), note.trim()))
  return lines.join('\r\n')
}
function download(name, value, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([value], { type: type + ';charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const modal = $('#dialog')
function show(title, html) {
  $('#dialog-title').textContent = title
  $('#dialog-text').innerHTML = html
  modal.showModal()
}
function confirmChange(title, description, action) {
  show(
    title,
    `<p>${description}</p><div class="actions"><button class="btn" id="cancel">Cancel</button><button class="btn primary" id="confirm">Confirm</button></div>`,
  )
  $('#cancel').onclick = () => modal.close()
  $('#confirm').onclick = () => {
    modal.close()
    action()
  }
  $('#cancel').focus()
}
$('#close').onclick = () => modal.close()
$('#brief').onclick = () =>
  show(
    'Your assignment',
    `
  <p>It’s April 6. Make one purchase round for seven products through June 1. Finance approved up to <b>$25,000</b>. You can leave cash unspent. Existing POs are funded separately.</p>
  <h3>1 · Read the revised schedule</h3>
  <p>With the original dates, ${original.atRisk} products would run out across ${original.zeroDays} item-days. The new dates raise that to ${baseline.atRisk} products and ${baseline.zeroDays} item-days. Select a product for its receipts and seasonal projection. Available cases are on hand less commitments, before today's receipts.</p>
  <h3>2 · Test two purchase plans</h3>
  <p>Choose one delivery per SKU. Regular costs the usual case price. Express adds 25% to the entire line. A receipt helps starting on its arrival date. Save a plan, then change quantities or delivery methods and compare.</p>
  <p>Count days 1–56. A stockout is a close at or below zero. Negative balances carry unmet demand forward. A safety gap is a close below the fixed target. June 1 surplus adds only positive balances above each target, at the regular unit cost. Stock is never transferred between items.</p>
  <h3>3 · Make the case</h3>
  <p>Prioritize service, weigh excess inventory and explain remaining risks. Complete all three notes and export your buyer memo. No single allocation wins every trade-off.</p>`,
  )
$('#rubric').onclick = () =>
  show(
    'Review your work · 10 points',
    `
  <p><b>2 · Accuracy</b> — Reconcile quantities, express fees and remaining budget.</p>
  <p><b>2 · Priorities</b> — Name the products you protected and quantify one alternative.</p>
  <p><b>2 · Timing</b> — Address both delays and any shortages before new receipts.</p>
  <p><b>1 · Carryover</b> — Value the June 1 excess above safety.</p>
  <p><b>2 · Mitigation</b> — Assign a remaining risk to an owner and name a date for action.</p>
  <p><b>1 · Communication</b> — Open with the amount you want approved and a clear recommendation.</p>`,
  )
$('#reset').onclick = () =>
  confirmChange(
    'Clear this order?',
    'This resets quantities and shipping to their defaults. Your memo and saved comparison stay intact.',
    () => {
      apply({ orders: emptyPlan(scenario), notes: read().notes })
      update()
    },
  )
$('#save').onclick = () => {
  const save = () => {
    pinned = read()
    update()
    $('#compare').scrollIntoView({ block: 'nearest' })
  }
  if (pinned)
    confirmChange(
      'Replace the saved plan?',
      'The current quantities and notes will replace your saved comparison.',
      save,
    )
  else save()
}
$('#csv').onclick = () =>
  download('Ridgeline-capstone-order.csv', '\uFEFF' + orderCsv(scenario, baseline, current), 'text/csv')
$('#report').onclick = () => {
  if (!pending(current, read().notes)) download('Ridgeline-buyer-memo.txt', memo(), 'text/plain')
}
products.forEach((_, i) => {
  $('#qty' + i).oninput = update
  $('#qty' + i).onfocus = (event) => event.target.select()
  $('#speed' + i).onchange = update
  $('#row' + i + ' .item').onclick = () => {
    const previous = expanded
    if (previous !== null) {
      $('#detail' + previous).hidden = true
      $('#row' + previous + ' .item').setAttribute('aria-expanded', 'false')
    }
    expanded = previous === i ? null : i
    if (expanded !== null) {
      $('#row' + i + ' .item').setAttribute('aria-expanded', 'true')
      $('#detail' + i).hidden = false
      inspect(i)
    }
  }
})
fields.forEach(
  (id) =>
    ($('#' + id).oninput = () => {
      updateMemo()
      persist()
    }),
)
restore()
update()
// Keep the budget visible while the learner edits lower rows on a phone.
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    $('#running').hidden = entry.boundingClientRect.bottom > 0
  }).observe($('#summary'))
}
