# From transaction lines to one item

A repair kit sells in pieces, a buyer orders cases, and two deliveries are on the way. What should one row mean? Write down the **grain** of each input before joining anything. A calculation can be correct on every row and still count the same order twice.

This exercise uses the imaginary SKU `LAB-1` at a single site. Run the two examples in SQLite. Both create their inputs inside a read-only query.

## 1. Agree on the inputs

| Input | One row represents | What to verify |
| --- | --- | --- |
| Catalog | One SKU at the planning site | Stable text ID, category, group, vendor, sourcing, units per case, cost per case |
| Inventory | One SKU at one site at the opening cutoff | One balance after summing distinct bins, reservations subtracted only once |
| Movement | One posted transaction line | Unique line ID, local transaction date, signed cases and signed revenue |
| Coverage | One site and Monday start date | Whether all seven days were loaded, including quiet days |
| Open purchases | One remaining delivery line | Unique line ID, SKU, open cases and a promised date if known |

Use a common unit before adding quantities. With 12 kits per case, a return of three kits contributes `−3 / 12 = −0.25` cases. Use the pack effective on the transaction date. Missing or zero pack size needs review. A vendor name can't tell you whether an item is imported. Use a verified item attribute.

## 2. Reproduce a common join error

One week has a sale of 15 cases and a return of one. Two open orders are due on the same day. Predict the result of the join before running it.

```sql
WITH
movement(sku, line_id, cases) AS (
  VALUES ('LAB-1', 'S1', 15), ('LAB-1', 'R1', -1)
),
purchase(sku, order_id, eta, cases) AS (
  VALUES ('LAB-1', 'A', '2026-04-28', 18),
         ('LAB-1', 'B', '2026-04-28', 12)
)
SELECT COUNT(*) AS joined_rows,
       SUM(m.cases) AS sold,
       SUM(p.cases) AS incoming
FROM movement AS m
JOIN purchase AS p ON p.sku = m.sku
```

The join produces **4 rows, 28 sold and 60 incoming**. Each movement appears once per order. Each order appears once per movement. `SUM(DISTINCT cases)` would also discard legitimate equal-sized lines.

To check this SKU's totals, keep the two inputs above and replace everything from `SELECT COUNT(*)` onward with this fragment. The two sums now run independently and return **14 sold and 30 incoming**.

```sql
SELECT (SELECT SUM(cases) FROM movement WHERE sku = 'LAB-1') AS sold,
       (SELECT SUM(cases) FROM purchase WHERE sku = 'LAB-1') AS incoming
```

Keep these series separate. Aggregate movements by site, SKU and week. Keep receipts at line level until the calculation sums them by arrival date. Attach both lists to a unique stock record using the site and SKU. Reconcile totals against the two independent inputs before adding filters.

## 3. Tell a quiet week from a missing week

Here the coverage calendar represents weeks after launch. Join by a half-open date range, including Monday and excluding the next Monday. A missing line in a verified complete week contributes zero. In an incomplete week even a positive partial sum can be misleading.

```sql
WITH
calendar(start_day, next_day, complete) AS (
  VALUES ('2026-03-16', '2026-03-23', 0),
         ('2026-03-23', '2026-03-30', 1),
         ('2026-03-30', '2026-04-06', 1)
),
movement(sku, line_id, sold_on, cases, revenue) AS (
  VALUES ('LAB-1', 'S0', '2026-03-19',  4,  160),
         ('LAB-1', 'S1', '2026-03-30', 15,  600),
         ('LAB-1', 'R1', '2026-04-05', -1,  -40)
)
SELECT c.start_day AS start,
       CASE WHEN c.complete = 1 AND COUNT(m.line_id) = COUNT(m.cases)
            THEN COALESCE(SUM(m.cases), 0) END AS cases,
       CASE WHEN c.complete = 1 AND COUNT(m.line_id) = COUNT(m.revenue)
            THEN COALESCE(SUM(m.revenue), 0) END AS revenue
FROM calendar AS c
LEFT JOIN movement AS m
  ON m.sku = 'LAB-1'
 AND m.sold_on >= c.start_day AND m.sold_on < c.next_day
GROUP BY c.start_day, c.complete
ORDER BY c.start_day
```

| start | cases | revenue | Why |
| --- | ---: | ---: | --- |
| 2026-03-16 | null | null | The feed stopped early |
| 2026-03-23 | 0 | 0 | Covered, no transactions |
| 2026-03-30 | 14 | 560 | Sale and return both posted |

**Try it.** Replace `-40` with `NULL`. The last week's cases stay at 14 and revenue becomes unknown. Comparing the count of non-null line IDs with the count of known amounts catches the missing price. Moving the SKU condition into a `WHERE` clause would remove the quiet week.

## 4. Assemble the model input

[The TypeScript types](../src/types.ts) define the handoff to [the calculator](../src/model.ts). For a private adaptation, build one `Item` per SKU at the selected site.

In the app, open **Data explorer**, select **All items**, then use **Export CSV** on each tab. The three files are ready for practice. Each uses text `sku` as the link to the catalog.

| Download | How it maps to an item | Check before use |
| --- | --- | --- |
| Items · `items.csv` | Rename `group_name` to `group` and `on_hand` to `onHand`. The other field names match. | One row per SKU. Keep missing stock or commitments null. |
| History · `history.csv` | Group by SKU into `history`. Rename `week_start` to `start` and keep `cases` and `revenue`. | Sort Mondays from oldest to newest. Stop before the planning week. Include missing weeks explicitly after launch. |
| Receipts · `receipts.csv` | Group by SKU into `receipts`. Map `po_id` to `id` and keep `eta` and remaining `cases`. | One purchase order may contain multiple products. Keep overdue and undated lines for review. |

**Practice check.** For the 13 Mondays from January 5 through March 30, 2026, count the known case values before summing them. `HL-280` has 12 known values because March 2 is missing. `WS-580` has 13 known zeros. The former needs a data check. The latter needs a demand review.

Validate finite values, dates, IDs and units before calling the model. TypeScript types alone do not validate an extract. An empty receipts array means the feed was checked and there are no open lines. Stop the run if the whole feed failed.

Keep private inputs in an approved, access-controlled environment. Files in a static web build are available to visitors. Use the [fictional generator](../src/dataset.ts) for public examples.

[Next exercise — size an order in a spreadsheet](build-your-own.md) · [Project overview](../README.md)
