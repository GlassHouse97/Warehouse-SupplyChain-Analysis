# The Monday buying meeting

**You are the inventory analyst at Pinecrest Outfitters.** It is Monday, April 6, 2026. Your buyer is about to call three suppliers. What should they ask for, and what evidence supports your recommendation?

[Download the full practice kit](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Practice.zip) · [Get just the Excel starter](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Starter.xlsx)

## Choose how to work

Extract the ZIP first. Everything you need for the first case is inside, including the data. You can finish a case without creating an account or installing the app.

| If you prefer | Open this | What to do |
| --- | --- | --- |
| A browser | `START-HERE.html` | Work offline through four cases. Check your numbers, write a recommendation, then **Save my work** before closing. This saves a text report. |
| Excel | `Ridgeline-Starter.xlsx` | Start on **Exercises**. Enter numbers or formulas in yellow cells. Use **Inputs** and **Daily** for cases 1–3. Save a copy. |
| The $25,000 capstone | `capstone.html` or `Ridgeline-Capstone.xlsx` | Read [the assignment](capstone.md). Try two allocations, then submit the order and a memo explaining your trade-offs. |
| SQL | `ridgeline.sqlite` and `sql/starter.sql` | Open the database in a SQLite editor, then run and adapt the starter queries one at a time. The tables are already loaded. |
| Python | `python/starter.py` | With Python 3.9 or newer, run `python python/starter.py` from the extracted folder. Edit the TODOs and rerun. No packages required. |
| Your own analysis tool | `data/` | Use items, history and receipts for the four cases. Use capstone for the budget challenge. Preserve text IDs, missing cells and negative values. |

All quantities are case equivalents unless stated otherwise. The company and all records are fictional. The optional GitHub links require internet access.

## Rules for the four short cases

- April 6 is day 0, April 20 is day 14, May 4 is day 28 and June 1 is day 56.
- Opening availability equals on-hand cases less commitments. The opening snapshot has no forecast deduction.
- Use the 13 Monday weeks from January 5 through March 30. The three products in cases 1–3 have steady demand, so weekly pace is signed cases divided by 13. Check that all 13 observations exist. The full app also models seasonality for other products.
- Safety target equals pace × (lead weeks + 1 base week + 0.10). Domestic lead is 2 weeks and imported lead is 8.
- Subtract pace ÷ 7 each day starting on day 1. Include positive scheduled receipts on their arrival date before comparing closing stock with the target. Keep overdue or undated lines separate.
- A balance **below** the target is a safety gap. A balance **at or below zero** is a stockout. Keep fractions until the final order quantity.

## 1 · Can the shipment wait?  —  10 minutes

**Trail Mug · TM-100.** A retailer is planning a spring promotion. The supplier insists PO-4100 is large enough.

1. How many cases can the buyer promise today? What weekly pace and safety target do you get?
2. On what day and date does stock first fall below safety? How many days below target occur before the delivery?
3. Does a safety gap mean the retailer will receive nothing? Write one sentence asking the supplier for a specific action by a specific date.

<details><summary>Hint</summary>

Calculate the balance for each day before the delivery. Compare the last day at or above the target with the following day. The day of receipt counts as a day with stock arriving.

</details>

## 2 · Which receipts count?  —  10 minutes

**Ridge Lantern · LT-210.** A colleague wants to add all open orders to available stock.

1. Identify which PO lines you trust through day 14, and total the quantities you include and exclude.
2. What is the closing balance on April 20? Is the item already below safety on April 6?
3. Name two POs to investigate. What would you ask the vendor or warehouse to confirm?

<details><summary>Hint</summary>

Inspect each promised date before you sum. A passed date does not establish that the product arrived.

</details>

## 3 · How many cases should we order?  —  15 minutes

**Summit Daypack · PK-320.** One new receipt can arrive on day 14. The buyer usually orders every two weeks, but is considering buying through the entire eight-week planning window.

1. Calculate weekly pace and the unrounded safety target.
2. Find the lowest projected balance during days 14–28 and days 14–56, including both endpoints. What single whole-case purchase would cover each window?
3. Compare estimated spend. Which order would you recommend if the buyer expects another delivery on day 28? State what would change your decision.

<details><summary>Hint</summary>

The balance at arrival already reflects demand since April 6. For each window, subtract its lowest balance from the fixed target. Round a positive shortfall up once. Use the per-case cost to compare spending.

</details>

## 4 · Can the buyer trust this report?  —  15 minutes

**Data audit.** Use the browser, SQL, Python or the full history CSV for this extension.

| SKU | Question |
| --- | --- |
| HL-280 | How many of the last 13 weeks have a numeric case value? Which date needs a data check? |
| WS-580 | How many weeks recorded a measured zero? What would you investigate before forecasting zero demand? |
| NV-820 | What is the signed 13-week total? How would dropping returns change your answer? |
| TB-780 | How many expected Mondays have no record at all? What date should you verify before filling any gap? |

**Bonus for SQL users.** A join between 13 sales weeks and three open PO lines for LT-210 inflated both totals. Run the last query in `sql/starter.sql`. Explain why it fails and fix the aggregation.

## Capstone · How would you spend $25,000? — 30–45 minutes

Two suppliers just changed dates. You get one purchase round across seven products. What deserves faster shipping? Which shortage would you accept? Compare two plans and defend your recommendation with costs, dates and remaining risks. Open `capstone.html` or the Excel capstone and use the [separate brief and scoring rubric](capstone.md). This exercise supplies its own seasonal forecasts and revised receipts.

## What to hand in for the short cases

For each case, write a short buyer note with your decision, one number or date that supports it, and the assumption you would verify next. Include your formula or query so someone else can reproduce it. The self-checker grades the numbers only.

> I recommend ____ by ____ because ____. Before committing, I would confirm ____.

## Data dictionary

| File and grain | Fields and meaning |
| --- | --- |
| `data/items.csv` · 64 rows, one per SKU | `sku` is a text key. `name`, `category`, `group_name`, `vendor` and `source` describe the item. `pack` is pieces per case. `cost` is USD per case. `on_hand` and `committed` are opening case counts. |
| `data/history.csv` · 16,957 rows, one per recorded SKU and Monday | `week_start` is the first day of the week. `cases` and `revenue` are signed net quantities and USD. Blank means unreported. Zero means measured zero. Some new items have fewer weeks. |
| `data/receipts.csv` · 61 rows, one per PO and SKU | `po_id` can span products. `eta` is the estimated date of arrival, which may be missing. `cases` is the expected quantity. |
| `data/capstone.csv` · 399 rows, one per SKU and date | Seven products × 57 dates. See the [field guide](capstone.md#reproduce-the-calculations) for opening stock, forecast, safety, regular case cost and receipts and balances before and after the delays. |

Dates use YYYY-MM-DD. The SQLite tables are named `items`, `history`, `receipts` and `capstone`. Join each fact table to the unique item key. Aggregate sales and orders separately before combining them.

## Check your work

Open the [worked decisions](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/blob/main/practice/answers.md) when you are ready. The [SQL](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/blob/main/practice/sql/solutions.sql) and [Python](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/blob/main/practice/python/solutions.py) solutions are separate from the starter scripts. The browser exercise can reveal a worked solution offline after an attempt.

[Return to the project](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis)
