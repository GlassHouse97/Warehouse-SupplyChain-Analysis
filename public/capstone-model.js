// Loaded as a classic script in both the hosted app and the standalone HTML.
// Prices are stored and added in cents. Daily case balances retain model precision.
globalThis.RidgelineBudget = (() => {
  function emptyPlan(scenario) {
    return scenario.products.map(() => ({ quantity: 0, mode: 'regular' }))
  }

  function validQuantity(value) {
    return Number.isSafeInteger(value) && value >= 0 && value <= 99999999
  }

  function evaluate(scenario, orders, original = false) {
    if (!Array.isArray(orders) || orders.length !== scenario.products.length)
      throw new Error('One decision per SKU is required.')
    const lines = scenario.products.map((item, i) => {
      const { quantity, mode } = orders[i]
      if (!validQuantity(quantity) || !['regular', 'express'].includes(mode))
        throw new Error('Invalid order for ' + item.sku)
      const express = mode === 'express'
      const arrival = quantity ? (express ? scenario.expressDay : scenario.regularDay) : null
      const price = Math.round(item.case_cost * 100 * (express ? 1 + scenario.premium : 1))
      const spend = price * quantity
      const path = item.path.map((record) => {
        const balance = original ? record.original_close : record.revised_close
        return balance + (arrival !== null && record.day >= arrival ? quantity : 0)
      })
      // Opening inventory is context only. Count each of the next 56 closes once per SKU.
      const closes = path.slice(1)
      const zeroDays = closes.filter((balance) => balance <= 0).length
      const gapDays = closes.filter((balance) => balance < item.safety).length
      const first = path.findIndex((balance, day) => day > 0 && balance <= 0)
      const before = arrival === null ? 0 : path.slice(1, arrival).filter((value) => value <= 0).length
      const end = path[scenario.days]
      const surplus = Math.max(0, end - item.safety)
      return {
        sku: item.sku,
        quantity,
        mode,
        arrival,
        price,
        spend,
        path,
        zeroDays,
        gapDays,
        before,
        first: first < 0 ? null : first,
        end,
        surplus,
        surplusValue: surplus * item.case_cost,
        premium: spend - quantity * item.case_cost * 100,
      }
    })
    const sum = (key) => lines.reduce((total, line) => total + line[key], 0)
    const spend = sum('spend')
    return {
      lines,
      spend,
      left: scenario.budget * 100 - spend,
      zeroDays: sum('zeroDays'),
      gapDays: sum('gapDays'),
      surplus: sum('surplus'),
      surplusValue: sum('surplusValue'),
      before: sum('before'),
      premium: sum('premium'),
      cases: sum('quantity'),
      atRisk: lines.filter((line) => line.zeroDays > 0).length,
    }
  }

  function pending(plan, notes) {
    if (!plan) return 'Correct the quantities before continuing.'
    if (plan.left < 0) return 'Reduce the order to fit the budget.'
    if (!plan.cases) return 'Allocate at least one case for this purchase round.'
    const remaining = notes.filter((note) => !note.trim()).length
    if (remaining)
      return (
        'Complete ' +
        remaining +
        ' more memo ' +
        (remaining === 1 ? 'section' : 'sections') +
        ' to export your recommendation.'
      )
    return ''
  }

  // Only generated product data, dates and numbers go in this file. The learner's prose
  // remains plain text in the memo and never becomes a spreadsheet formula.
  function orderCsv(scenario, baseline, plan) {
    if (!plan || plan.left < 0 || !plan.cases) throw new Error('A funded order is required.')
    const rows = [
      [
        'sku',
        'item',
        'vendor',
        'order_cases',
        'delivery',
        'arrival',
        'price_usd',
        'line_usd',
        'stockout_days_without_order',
        'stockout_days_with_order',
        'pre_arrival_stockout_days',
        'first_stockout_with_order',
        'days_below_safety',
        'last_close_cases',
        'surplus_cases',
        'surplus_at_cost_usd',
        'regular_price_usd',
        'express_fee_usd',
        'stockout_days_avoided',
      ],
    ]
    plan.lines.forEach((line, i) => {
      const item = scenario.products[i]
      rows.push([
        item.sku,
        item.name,
        item.vendor,
        line.quantity,
        line.quantity ? line.mode : 'defer',
        line.arrival === null ? '' : item.path[line.arrival].stock_date,
        line.quantity ? (line.price / 100).toFixed(2) : '',
        (line.spend / 100).toFixed(2),
        baseline.lines[i].zeroDays,
        line.zeroDays,
        line.before,
        line.first === null ? '' : item.path[line.first].stock_date,
        line.gapDays,
        Math.round(line.end),
        Math.round(line.surplus),
        line.surplusValue.toFixed(2),
        item.case_cost.toFixed(2),
        (line.premium / 100).toFixed(2),
        baseline.lines[i].zeroDays - line.zeroDays,
      ])
    })
    return rows
      .map((row) =>
        row
          .map((value) => (typeof value === 'string' ? '"' + value.replaceAll('"', '""') + '"' : value))
          .join(','),
      )
      .join('\r\n')
  }
  return { emptyPlan, evaluate, validQuantity, pending, orderCsv }
})()
