# Build a replenishment decision in a spreadsheet

A buyer can place an order today for delivery in two weeks. Another shipment is already on its way. **How many cases should the buyer order, and will they arrive in time?**

Use an empty spreadsheet to solve this before reading the code. This exercise uses the imaginary `LAB-1` repair kit from [the SQL tutorial](data-model.md). Assume the missing records have now been reconciled. The exercise starts on Monday, April 6, 2026, with 13 complete weeks of history.

## 1. Set up the assumptions

Enter the labels in column G and the values or formulas in column H. Measure stock in cases and use calendar days for delivery dates. For this exercise, the last 13 weeks totaled 182 cases after returns and there is no recurring seasonal pattern.

| Cell | Label | Enter | Result |
| --- | --- | --- | ---: |
| H2 | On hand | `90` | 90 |
| H3 | Committed to customers | `24` | 24 |
| H4 | Available now | `=H2-H3` | 66 |
| H5 | Weekly pace | `=182/13` | 14 |
| H6 | Domestic lead time in weeks | `2` | 2 |
| H7 | Base weeks | `1` | 1 |
| H8 | Buffer as a fraction of one week | `10%` | 0.10 |
| H9 | Safety target | `=H5*(H6+H7+H8)` | 43.4 |
| H10 | Arrival day for a new order | `=ROUNDUP(H6*7,0)` | 14 |
| H11 | Existing orders' arrival day | `22` | 22 |
| H12 | Existing orders' total cases | `30` | 30 |

The buffer adds 1.4 cases. In the spreadsheet, enter `10%`. In the app's [Rules type](../src/types.ts), the same setting is `buffer: 10`. Keep the 43.4 target at full precision for comparisons.

## 2. Build a four-week projection

Use row 1 for headers. Enter rows 2 and 3, then fill **row 3** down to row 30. Day 0 represents opening inventory. Each new day consumes two cases. Count an arrival on its promised date before checking that day's closing balance.

| Column | Header | Row 2 | Row 3 |
| --- | --- | --- | --- |
| A | Day | `0` | `=A2+1` |
| B | Without receipts | `=$H$4` | `=B2-$H$5/7` |
| C | Arrivals today | `=IF(A2=$H$11,$H$12,0)` | `=IF(A3=$H$11,$H$12,0)` |
| D | With existing receipts | `=B2+C2` | `=B3+SUM($C$2:C3)` |
| E | Below target | `=D2<$H$9` | `=D3<$H$9` |

Find the first `TRUE` in column E. Then find the lowest balance in D from the proposed arrival through day 28, inclusive. With a two-week ordering interval this also covers one regular cycle after arrival.

| Day | Without receipts | With existing receipts | What to notice |
| ---: | ---: | ---: | --- |
| 11 | 44 | 44 | Still above 43.4 |
| 12 | 42 | 42 | First breach, two days before the proposed delivery |
| 14 | 38 | 38 | First day the proposed order could help |
| 21 | 24 | 24 | Lowest balance after the proposed arrival |
| 22 | 22 | 52 | Two existing orders add 30 cases |
| 28 | 10 | 40 | The ending balance hides the earlier dip |

## 3. Write the recommendation

Enter this in H13 to size one new receipt through day 28.

```text
=IF(H10>28,"Outside window",ROUNDUP(MAX(0,H9-MINIFS(D2:D30,A2:A30,">="&H10)),0))
```

**Order 20 cases and ask whether delivery can move up to April 18.** The gap at the low point is 43.4 − 24 = 19.4 cases. Rounding up covers the gap. Sizing from day 28 alone would suggest only four cases. The normal April 20 delivery still leaves April 18 and 19 below target.

Check your recommendation by adding `=D2+IF(A2>=$H$10,$H$13,0)` in F2 and filling down. The day-21 balance should be 44. Change H10 to 12 to test an expedited arrival while keeping the usual safety policy. Check that every value in F now meets the target.

**Try a longer lead.** Restore H10's formula and change H6 to 8, the imported default. The target rises to 127.4 and the order arrives outside the window. A blank or unavailable estimate in this situation should prompt a longer projection. Calling it a zero order would conceal the risk.

## 4. Check the spreadsheet against the app

After installing the project dependencies, run `node --import tsx` from the project folder. Paste the following lines into the Node prompt. This uses the same calculation function as the interface. The history contains one quiet week and one busy week, with 182 cases in total.

```js
const { plan, dateAt } = require('./src/model.ts')
const asOf = '2026-04-06'
const item = {
  sku: 'LAB-1', name: 'Repair kit', category: 'Tools', group: 'Repair',
  vendor: 'Practice supplier', source: 'Domestic', pack: 12, cost: 25,
  onHand: 90, committed: 24,
  history: [28, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 0, 14]
    .map((cases, i) => ({ start: dateAt(asOf, (i - 13) * 7), cases, revenue: cases * 40 })),
  receipts: [
    { id: 'A', eta: '2026-04-28', cases: 18 },
    { id: 'B', eta: '2026-04-28', cases: 12 }
  ]
}
const rules = { lead: 2, base: 1, buffer: 10, interval: 2 }
console.log(plan(item, asOf, rules, 4).coverage)
```

Look for `early: 12`, `lowDay: 21` and `quantity: 20`. Try `plan(item, asOf, rules, 4, 12).coverage` to bring the delivery forward. The quantity stays at 20 and `early` becomes `null`. Type `.exit` when finished.

## 5. Test the model before using it

Start with one site, one buyer and a small set of contrasting SKUs. Agree on what the buyer can change, how long delivery takes, and whether a commitment is already reflected in available inventory.

1. **Freeze a past Monday.** Reconstruct only records available that morning. Exclude future invoices and revised delivery dates. If historical inventory snapshots are missing, you can test demand forecasts independently.
2. **Forecast the following 30 days.** Compare the [seasonal model](../src/model.ts) against a simple benchmark of `max(0, signed cases over 13 weeks) × 30 / 91`. Use the same items and dates for both.
3. **Score both forecasts.** Sum daily signed movement over the same 30 days. Four complete weekly totals cover only 28 days. Subtract actual cases from predicted cases. Errors of +10 and −6 give a mean absolute error of 8 cases and an average bias of +2. A small bias can hide large misses. Track missing evaluations separately.
4. **Repeat across seasons.** Reserve the most recent periods for a final check after choosing assumptions. Separate stockout periods because shipments can understate demand. Score promised arrival accuracy separately from sales accuracy.
5. **Review the exceptions with a buyer.** Ask which recommendations were actionable. Capture supplier minimums, case packs, capacity limits and late deliveries before automating any decision.

For a private implementation, reconcile stock, movement and open orders using [the input checks](data-model.md). Keep the public build synthetic. Customer names, vendor prices, source exports and connection credentials have no place in a downloadable demo.

[Project overview](../README.md)
