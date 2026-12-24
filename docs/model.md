# From signed sales to an order

Use [the calculator](../src/model.ts) alongside this guide. Every result belongs to one product and one warehouse. The basic unit is the case. A returned piece in a pack of twelve contributes −1/12 of a case.

## Decide what is known

The snapshot is the opening of Monday, April 6, 2026. Day zero subtracts committed stock once and includes any delivery due that day in the receipt scenario. The first forecast deduction is on April 7. A missing count or commitment makes available stock unknown. A missing recent week prevents a forecast. An observed zero is valid evidence.

The model uses net cases, including returns. Revenue and cost appear in the explorer and draft estimates but never drive demand. The dashboard rounds for readability. The **Calculation precision** panel shows up to six decimal places, while raw CSV downloads preserve the inputs.

## Estimate weekly pace

The most recent 13 complete Monday–Sunday weeks set the demand level. Older observations describe how the time of year affects that level.

1. Collect complete ISO week-years with at least 13 positive weeks. Floor negative weeks at zero only while building each annual profile. Divide each week's cases by that year's weekly mean. This lets two years with very different total sales inform the same seasonal curve.
2. With at least two qualifying years, take the median ratio for each week. Require two years on the same side of average before accepting the change. Shrink the change from 1 by multiplying it by `n / (n + 2)`, where `n` is the number of observations for that week. Normalize weeks 1–52 to average 1. For a scarce week 53, average the neighboring factors.
3. If fewer years qualify, spread weekly cases evenly across their dates. Compare monthly daily rates with their annual rate for complete calendar years among the preceding three. Blend the resulting factors halfway toward 1. Without enough evidence for that method, use a flat rate.
4. Divide the nonnegative recent net total by the sum of daily factors in those 91 days. Multiply that deseasonalized daily rate by each future date's factor. Sum the next 30 days of demand and multiply by 7/30.

**Why remove the recent seasonal effect first?** Suppose a product normally sells 10 cases a week, but the past 13 weeks were in a period with a factor of 1.5. Observed pace would be 15. If the next period has a factor of 1.2, the model should predict 12. Multiplying the observed 15 directly by 1.2 would give 18.

Open Pathfinder Compass (`NV-840`) to compare the recent average with its forecast. Tent Repair Kit (`TG-480`) uses the monthly fallback and Folding Trek Poles (`WP-870`) uses the flat fallback. Headlamp Strap (`HL-280`) is missing one recent week. Spare Bite Valve (`WS-580`) records zero recent movement. Both need investigation for different reasons.

## Define the buying policy

This lab calls its coverage target *safety stock*. It includes expected lead-time demand. It is a policy choice, different from a statistical safety stock calculation based on a target service level and variance.

```text
available   = on hand − committed
weekly pace = 30-day forecast × 7 ÷ 30
target      = weekly pace × (lead weeks + base weeks + buffer percent ÷ 100)
```

Defaults are one base week, 10% of one week of pace, a two-week domestic lead and an eight-week imported lead. The source comes from the item. A lead override changes the assumed delivery time. An order interval override controls how long a regular order must last. By default the interval follows the lead, with a weekly interval for same-day delivery.

Each [rule](../src/rules.ts) field resolves separately. Start with the catalog and apply all-item, category, group, vendor and item overrides in that order. An empty field leaves the previous value in effect.

## Project the balance

Hold the target fixed. For each date, subtract cumulative demand from available stock to get the baseline. In a second series, add each positive, dated open receipt on its ETA. Ignore overdue and undated receipts for that series and flag them for follow-up. Both paths share exactly the same demand.

A gap starts strictly below the target. A stockout means zero or fewer cases remain available. The Watchlist reports the first occurrence inside the selected horizon. The overview chart counts SKUs at or below zero at each weekly point, so an item may recover between points.

**PO analysis** subtracts just the line being assessed from the scheduled balance on its ETA. Other lines on the same day remain in both figures. A line is late for safety when the previous day closed below target. A shortage on arrival is measured after all that day's receipts. Adding these gaps across POs for the same item and date would double count the shortage.

## Size a single new receipt

For each proposed delivery use both endpoints of the sizing window.

```text
regular ETA = opening date + round up(lead weeks × 7) days
regular end = regular ETA + round up(order interval × 7) days
low         = minimum scheduled balance from arrival through sizing end
order cases = round up(max(0, target − low))
```

The **Next PO** column uses the regular end. The **Item charts** experiment uses the end of the selected look-ahead and lets you move the arrival. An ETA beyond that end leaves the experiment unavailable. The two scenarios are alternatives. Only existing open orders enter scheduled stock.

For Summit Daypack, 62 available cases and 12.5 cases per week give a target of 38.75. The balance on day 28 is 12. A regular receipt on day 14 needs 27 cases because 26.75 must round up. Through day 56 the low reaches −38, requiring 77 cases instead. Changing look-ahead alone leaves the regular recommendation at 27.

Always check for a separate earlier gap. Buying more for a later arrival cannot repair a past day. An expedited shipment, a transfer or a different promise to the customer may be needed.

## Before using these ideas elsewhere

The lab deliberately leaves out supplier minimums, pallet multiples, storage limits, expiry, substitution, multi-site transfers and variable delivery reliability. Fulfilled sales can understate demand during shortages. Subtracting every commitment at opening can overlap demand already embedded in sales history. Compare assumptions against historical snapshots before making operational decisions. The [spreadsheet exercise](build-your-own.md) includes a validation plan.

[Back to Ridgeline](../README.md)
