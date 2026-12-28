# The $25,000 buying challenge

**You have 30–45 minutes before the purchasing meeting.** It's April 6, 2026, at Pinecrest Outfitters. Two suppliers just moved delivery dates. Finance will approve up to $25,000 in new orders. The buyer wants products available through June 1 and as little excess stock as possible.

**What should we buy today, what can wait, and what will you do about the shortages you accept?** Give the manager one recommendation and show how it compares with an alternative. All products, costs and orders are fictional.

[Download the practice kit](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Practice.zip) · [Download just the Excel challenge](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Capstone.xlsx)

## Choose a workspace

- **Browser** · Extract the ZIP and open `capstone.html`. Select a product to see its sales context, receipts, chart and daily calculations. Enter cases and choose a delivery method. Use **Save for comparison**, change the order, then **Switch plans** to revisit either version with its notes. Fill in all three memo sections. Download the **buyer memo** and **order CSV** before closing. A browser may restrict saving files locally between visits.
- **Excel** · Open `Ridgeline-Capstone.xlsx`. Enter cases in **Plan H13:H19** and delivery methods in **I13:I19**. Inspect **Daily** to find the first day a product runs out. **Data** contains the original inputs. Save a copy for each alternative. On the version you recommend, answer the six prompts in **Rationale D10:D15**.
- **SQL, Python or BI** · Use `data/capstone.csv` or the `capstone` table in `ridgeline.sqlite`. Follow the calculation notes below. Hand in your seven decisions, the calculation or query and a short memo.

The challenge uses fixed planning assumptions. Your other Ridgeline orders or rule changes stay separate. Excel and the browser each keep their own work.

## Read the supplier updates

| Supplier and order | Cases | Original arrival | Revised arrival |
| --- | --- | --- | --- |
| Balsam Arch · PO-5206 | 55 Foam Bedrolls (BD-660) and 63 Reservoirs (WS-560) | May 25 | June 8 |
| Kitebeam Supply · PO-5504 | 105 Pine Tarps (TG-470) | April 24 | May 15 |

Existing purchase orders are paid for separately. Keep all other dates unchanged. Count existing receipts once, on arrival. A shipment after June 1 cannot help during this window.

## Build two plans

1. **Find the exposure.** Before buying anything, compare the original and revised schedules. Which item runs out first? Which item recovers by June 1, hiding an earlier shortage? Use a specific date and closing balance.
2. **Allocate the money.** Buy whole cases of at least one product. Enter 0 for anything deferred. Choose one delivery per product. Regular arrives **April 20** at standard cost. Express arrives **April 10** and adds **25%** to the entire line. Include the premium in the $25,000 cap. Unspent cash is allowed.
3. **Challenge your assumptions.** Try a different priority. For example, protect the spring event's fast seller in one plan, then keep as many different items available as possible in the other. Hold one quantity fixed and switch the shipping speed. What does each extra dollar buy? Can a larger regular order fix a shortage before April 20?
4. **Choose one plan.** Compare spend, products that run out, days below safety and June 1 excess. Identify one delayed order or demand assumption that could change your recommendation.

## Defend the decision

Start with “I recommend approval of $____ to buy ____ cases because ____.” Include the cost of faster shipping, the budget left and at least one product you deferred or limited. Give one dated example of how a supplier change affected your decision. End with the person you would contact, a deadline and what you would ask them to do.

| Self-review | Points |
| --- | ---: |
| The whole-case order, express fees and remaining budget reconcile. | 2 |
| I identify what I protected and quantify a trade-off against an alternative. | 2 |
| I account for both delays and check for shortages before my purchases arrive. | 2 |
| I value the June 1 excess at regular cost. | 1 |
| I name a remaining risk, when it starts, who will act and by when. | 2 |
| I open with a clear recommendation and approval amount. | 1 |

Several allocations can earn all 10 points. The browser checks your math and whether you've written all three sections. Use the rubric to judge the reasoning.

## Reproduce the calculations

The 399 rows cover seven products and 57 dates each. The key is `sku` plus `day`. Fields such as `case_cost` repeat on every date. Charge each order just once.

| Fields | How to use them |
| --- | --- |
| `sku`, `name`, `vendor`, `case_cost` | Product code, name, supplier and regular USD per case. |
| `available`, `pace`, `safety` | Opening stock after commitments and before April 6 receipts, weekly forecast pace and fixed safety target. The target is pace × 3.1 for these seven domestic items. |
| `day`, `stock_date`, `demand` | April 6 is day 0 with no demand deduction. Use the supplied daily forecast, which can vary by week. Score only days 1–56, April 7 through June 1. |
| `original_incoming`, `revised_incoming` | Cases due each day on the initial and delayed schedules. |
| `original_close`, `revised_close` | Balances after existing receipts and demand, before any new order. Negative stock carries unmet demand forward. |

For a quick starting point in SQLite, run this query.

```sql
SELECT sku,
       MIN(CASE WHEN revised_close <= 0 THEN stock_date END) AS first_stockout,
       SUM(CASE WHEN original_close <= 0 THEN 1 ELSE 0 END) AS original_days,
       SUM(CASE WHEN revised_close <= 0 THEN 1 ELSE 0 END) AS delayed_days
FROM capstone
WHERE day BETWEEN 1 AND 56
GROUP BY sku
ORDER BY delayed_days DESC, sku;
```

- **Planned close** equals `revised_close` plus your new quantity on every date from arrival onward. Use day 4 for Express or 14 for Regular. The revised balance already includes the existing POs.
- **Stockout days** count every product that closes at or below zero each day. Two items out on the same date count twice. **Days below safety** count every close strictly below its item's target and include stockouts.
- **June 1 surplus** equals the sum of `max(0, planned close − safety) × case_cost` across products on day 56. Keep full precision until displaying totals. Do not offset one product's shortage with another's surplus.

After submitting your recommendation, compare it with [two worked plans and a manager's debrief](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/blob/main/practice/capstone-debrief.md). The examples are separate from the download so you can try the challenge first.
