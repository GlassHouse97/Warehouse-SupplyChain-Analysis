# Capstone debrief · Two ways to spend $25,000

**Try the [challenge](capstone.md) before reading further.** Both plans below leave **46 stockout SKU-days**. One concentrates the shortage in a single fast seller. The other protects that seller and spreads the risk across two products. Ask the buyer which customer commitments matter most.

## Start with the revised schedule

The [daily data](data/capstone.csv) cover seven products. April 6 is the opening snapshot. Score days 1–56, April 7 through June 1. Each product contributes one stockout SKU-day for each close at or below zero. Days below safety include those stockouts. A single date can contribute up to seven to either count.

- **Balsam Arch** moved PO-5206 from May 25 to June 8. The 55 cases of bedrolls and 63 cases of reservoirs now arrive after the forecast ends. The reservoir shortage grows from three days to eleven. The bedroll shortage deepens even though its duration stays at 43 days.
- **Kitebeam Supply** moved 105 cases of tarps on PO-5504 from April 24 to May 15. The tarp balance falls to −35.83 on May 14 and finishes positive on June 1. Checking only the final balance would miss the entire eleven-day outage.

| Scenario | New spend | Budget left | SKUs with a stockout | Stockout SKU-days | SKU-days below safety |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original dates, no purchase | $0 | $25,000 | 5 | 154 | 273 |
| Revised dates, no purchase | $0 | $25,000 | 6 | 173 | 294 |
| A · Keep six products available | $24,988 | $12 | 1 | 46 | 204 |
| B · Protect the high-volume seller | $24,958 | $42 | 2 | 46 | 218 |

## Build the orders

For each SKU, start with `revised_close`. Existing receipts are already included and funded. Add the new quantity to each date from arrival onward. Regular arrives April 20. Express arrives April 10 and costs 25% more per case.

To keep every closing balance **strictly positive**, check dates before arrival first. Then find the lowest close from arrival through June 1. If the low is zero or negative, take its absolute value, round down and add one case. For example, the Daypack low of −38 needs 39 cases because 38 would leave exactly zero. Keep full precision when comparing fractional balances.

| SKU | Method | Cost per case | A cases | A spend | B cases | B spend |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| BD-660 · Foam Bedroll | Regular | $79 | 76 | $6,004 | 76 | $6,004 |
| TG-470 · Pine Tarp | Regular | $72 | 36 | $2,592 | 36 | $2,592 |
| NV-830 · Pocket Trail Log | Express | $45 | 28 | $1,260 | 254 | $11,430 |
| PK-320 · Summit Daypack | Regular | $120 | 39 | $4,680 | 0 | $0 |
| WS-560 · Reservoir 2L | Regular | $88 | 32 | $2,816 | 32 | $2,816 |
| TG-450 · Alloy Stake Set | Regular | $92 | 83 | $7,636 | 23 | $2,116 |
| TM-100 · Trail Mug | No order | $48 | 0 | $0 | 0 | $0 |

The Trail Log first runs out on April 11. Express is necessary to avoid that early gap. Its unit cost is $36 × 1.25 = $45. Buying the full 254 cases alongside the other orders in A would cost $23,728 + $11,430 = **$35,158**. Preventing every stockout would exceed the budget by $10,158.

### Plan A · Buyer recommendation

> Approve $24,988 to keep six products available through June 1. After $23,728 of regular orders, the remaining $1,272 covers 28 Express cases of Trail Logs. This protects the opening weekend but leaves the logs out from April 17 through June 1. Ask merchandising to confirm a substitute before April 17.

### Plan B · Buyer recommendation

> Approve $24,958 if continuous Trail Log availability is the priority. Cutting $4,680 from daypacks and $5,520 from stakes frees $10,200. Spend $10,170 of that on 226 more Express cases at $45 each. Confirm the April 10 delivery with Kitebeam. Ask the sales team to offer alternate stakes to trail crews before May 9 and arrange daypack substitutes before May 11.

Plan B trades 46 stockout days on the Trail Log for 24 on stakes and 22 on daypacks. It also incurs 14 more days below safety. The Express premium alone rises from $252 to $2,286.

Both plans finish with **13 cases above safety worth $624**, entirely from Trail Mugs. The 75-case closing balance exceeds the 62-case target by 13 cases at $48 each. Compute excess separately for each SKU before summing. One item's surplus cannot cover another item's shortage.

**Discussion prompt.** Both plans leave the Reservoir 2L only 0.084 cases above zero on June 1. If promotion demand rises by one case, which purchase would you trim to buy another $88 case? Check the revised dates and total again.

## Score the reasoning out of 10

Other allocations can earn full credit. Award one point for each specific check met.

| Area | Points | What earns credit |
| --- | ---: | --- |
| Accuracy | 2 | Whole cases within budget including Express premiums. Spend and remaining budget reconcile. |
| Priorities | 2 | Names the products or commitments protected. Quantifies a trade-off against another plan. |
| Timing | 2 | Uses both revised PO dates. Checks for shortages before the proposed delivery. |
| Carryover | 1 | Identifies and values excess above each SKU's safety target on June 1. |
| Mitigation | 2 | Names a remaining risk and when it starts. Assigns a specific action to an owner by a date. |
| Communication | 1 | Opens with an approval request and the amount, in language a buyer can act on. |
