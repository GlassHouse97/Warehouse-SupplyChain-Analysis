# Worked decisions for the Monday buying meeting

[Questions and downloads](README.md) · [SQL solutions](sql/solutions.sql) · [Python solutions](python/solutions.py)

Each case has a numerical answer and a judgment call. A different recommendation can be reasonable if you explain the trade-off and identify what you need to verify.

## 1 · Can the shipment wait?

**Ask for PO-4100 by May 2.** A May 6 delivery leaves four days below safety. Stock stays positive throughout that gap, so this is a warning about risk, not a claim that a sale was lost.

- Available on April 6 is 150 − 15 = **135 cases**.
- Weekly pace is 260 ÷ 13 = **20 cases**. Safety is 20 × (2 + 1 + 0.10) = **62 cases**.
- Day 25 closes at 135 − 20 × 25 ÷ 7 ≈ 63.57. On day 26, May 2, that falls to 60.71. This is the first day below 62.
- May 2 through May 5 gives **four days**. The 100-case delivery lifts the May 6 close from 49.29 to 149.29.

If that delivery cannot move, calculate the smallest earlier top-up. Day 29 closes at about 52.14. Covering the gap to 62 requires 10 additional cases. Recheck the rest of the horizon after adding them.

## 2 · Which receipts count?

**Use PO-4201 in the dated projection and investigate the other two.** Opening availability is 105 − 20 = 85. At 130 ÷ 13 = 10 cases per week, the imported target is 10 × 9.1 = 91, so the item starts six cases below target.

| Order | Cases | Decision |
| --- | ---: | --- |
| PO-4200 | 40 | March 30 has passed. Check receiving records and request a new date if the order is still open. |
| PO-4201 | 100 | Include on April 20. Ask whether any cases could come sooner. |
| PO-4202 | 25 | The ETA is blank. Ask the supplier for a confirmed delivery date. |

The dated scenario includes **100 cases** and excludes **65**. The April 20 close is 85 − (14 × 10 ÷ 7) + 100 = **165 cases**. Adding every PO would overstate the close by 65.

## 3 · How many cases should we order?

**Approve 27 cases if the next buying cycle is reliable.** Ask about supplier capacity and the next replenishment date before committing an additional $6,000.

Opening availability is 72 − 10 = 62 cases. Net movement of 162.5 cases across 13 weeks gives a pace of **12.5**. The target is 12.5 × 3.1 = **38.75 cases**. No open receipt offsets demand, so the last day of each window is the lowest day.

| Coverage | Low before new order | Gap to safety | Order | Estimated cost |
| --- | ---: | ---: | ---: | ---: |
| Days 14–28 | 62 − 50 = 12 | 26.75 | **27** | $3,240 |
| Days 14–56 | 62 − 100 = −38 | 76.75 | **77** | $9,240 |

Both orders leave 39 cases at the end of their respective windows. A larger order might make sense if the next buying cycle is disrupted. Rounding the 12.5 pace first changes the recommendation.

## 4 · Can the buyer trust this report?

| SKU | Rows present | Numeric weeks | Measured zeros | Negative weeks | Observed subtotal | Full 13-week total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| HL-280 | 13 | **12** | 0 | 0 | 53 | Unknown |
| WS-580 | 13 | 13 | **13** | 0 | 0 | 0 |
| NV-820 | 13 | 13 | 0 | 1 | 84.5 | **84.5** |
| TB-780 | 7 | 7 | 0 | 0 | 53.166667 | Unknown |

- **HL-280** has a record on March 2 with no quantity. Verify the load before accepting a total.
- **WS-580** has a complete zero series. Check whether stock was available and whether the item is still active.
- **NV-820** includes a return of 1.5 cases on March 16. Dropping that row would overstate the total as 86.
- **TB-780** has **six absent Mondays**. Confirm when the product launched and when reporting began.

### Bonus · The inflated join

Each of the 13 history rows matches all three PO rows. The resulting 39 rows report 390 cases sold and 2,145 incoming. Aggregate each input separately to get 130 net cases and 165 open cases, of which only 100 are dated and eligible. Removing duplicate *amounts* would also discard legitimate repeated values.

## Score your recommendation

Give each case one point for each of four things. Can another analyst reproduce your numbers? Did you identify the decision and date? Did you state the assumption that could change the decision? Did you name the next action and the person who can confirm it? A complete four-case submission earns 16 points.

To run the Python key, save `solutions.py` next to the unmodified `starter.py` and run `python python/solutions.py` from the extracted folder. For SQL, run each complete statement against `ridgeline.sqlite`.
