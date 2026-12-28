# Ridgeline · Supply Chain Lab

**Can a shipment be big enough and still arrive too late?** You're the inventory analyst at a fictional outdoor equipment distributor. Your buyer has a supplier call this morning. Use the sales, inventory and open orders to decide what to ask for.

## Download and try it yourself

**[Download the practice kit (.zip)](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Practice.zip)** &nbsp; · &nbsp; [Excel starter](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Starter.xlsx) &nbsp; · &nbsp; [Excel capstone](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/public/downloads/Ridgeline-Capstone.xlsx)

1. **Extract the ZIP** and open `START-HERE.html` in your browser. It runs offline without an account or installation.
2. **Start with Trail Mug.** Give yourself 10 minutes. Check your calculations and write one recommendation for the buyer.
3. **Save your work** to download your answers and decision notes as a text file before closing. Compare them with the [worked decisions](practice/answers.md) when you're ready.

## The $25,000 buying challenge

**Two suppliers just delayed shipments. You have seven products, eight weeks and $25,000.** Do you pay for faster delivery to protect a high-volume seller, or use that money to keep more products on the shelf?

Open **`capstone.html`** from the extracted kit or choose **$25k capstone** in the app. You can start here or warm up with the [four short cases](practice/README.md).

1. Inspect the changed purchase orders and daily balances. Choose how many cases to buy and when they should arrive.
2. Save one plan. Try a different allocation and compare stockout days, safety gaps, cash left and excess inventory.
3. Export a seven-line order CSV and a memo defending your decision. Use the 10-point rubric to review your reasoning.

[Read the assignment](practice/capstone.md) · [Inspect the daily data](practice/data/capstone.csv) · [Compare worked plans after your attempt](practice/capstone-debrief.md)

![Unsolved buying challenge with two delayed orders, a $25,000 budget and seven products](docs/images/capstone.png)

## Pick a case

| Case | Your assignment | Skill | Time |
| --- | --- | --- | --- |
| 01 · Trail Mug | Find the last acceptable delivery date and explain the risk of waiting. | Available stock and safety | 10 min |
| 02 · Ridge Lantern | Decide which orders to include and which suppliers to call. | Receipt timing and exceptions | 10 min |
| 03 · Summit Daypack | Compare two order sizes and defend the extra spend or savings. | Replenishment and cash commitments | 15 min |
| 04 · Data audit | Spot missing weeks, recorded zeros and returns before using a forecast. | Data quality and interpretation | 15 min |
| [Capstone · $25,000](practice/capstone.md) | Allocate a limited budget after two suppliers change dates. Defend your decision to the purchasing manager. | Purchasing, service and working capital | 30–45 min |

### Prefer your own tools?

- **Excel** · The starter has 12 self-checking questions for the first three cases. The capstone workbook adds an editable purchasing plan, daily calculations and six prompts for your recommendation.
- **SQL** · Open the preloaded [SQLite database](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis/raw/refs/heads/main/practice/ridgeline.sqlite) and try the [starter queries](practice/sql/starter.sql).
- **Python** · Run [the starter script](practice/python/starter.py) from the extracted kit with Python 3.9+. It uses only the standard library.
- **Power BI, Tableau or spreadsheets** · Use the [data dictionary](practice/README.md#data-dictionary) and the four CSVs in the kit. Preview [items](practice/data/items.csv), [weekly sales](practice/data/history.csv), [open receipts](practice/data/receipts.csv) and [daily capstone balances](practice/data/capstone.csv) individually on GitHub.

## Why I built Ridgeline

I spent months building inventory planning tools. One lesson kept coming up. A summary can show enough stock at the end of the month while hiding several difficult days in the middle. I wanted new analysts to be able to trace a buying decision from a row of data to a conversation with a supplier.

The full app adds seasonal forecasts, adjustable buying rules and a practice order builder. [Run it locally](#run-locally) to move beyond the four cases, or [study the calculations](docs/model.md) without setting up the code.

<details>
<summary>See the full planning workspace and a solved lesson (contains answers)</summary>

![Inventory watchlist and projected stockouts with and without purchase orders](docs/images/watchlist.png)

![Guided exercise with a worked solution](docs/images/lesson.png)

</details>

## Inside the lab

| Workspace | What you can do |
| --- | --- |
| Watchlist | Sort, filter, bookmark items and export the matching rows. Change the risk window from 1 to 26 weeks. |
| Item charts | Inspect signed movement, daily balances, safety, unrounded inputs and scheduled receipts. Try a different arrival date. |
| PO analysis | Compare balances at the estimated arrival date with and without each specific purchase order. |
| Order builder | Change quantities and requested dates, compare vendor totals and export a practice purchase order. |
| Planning rules | Set lead, order interval, sourcing, base weeks and buffer across the catalog or for a category, group, vendor or SKU. |
| Guided lessons | Work through five shorter multiple-choice decisions with feedback and links to the implementation. |
| Case studies | Solve four assignments independently, check your work and download a buyer memo. |
| $25k capstone | Budget across seven products, compare allocations and export your purchasing recommendation. |
| Data explorer | Download the item, movement and receipt tables as CSV and check the analysis independently. |

## Build your own model

Start with the smallest version you can reconcile by hand. These resources follow that path.

1. [Turn transactions into trustworthy inputs](docs/data-model.md). Run two SQLite examples, catch a join that doubles demand and distinguish a missing week from a measured zero.
2. [Size an order in a spreadsheet](docs/build-your-own.md). Build a daily projection from scratch and compare your answer with the TypeScript function.
3. [Read the forecasting and replenishment model](docs/model.md). Follow the seasonal adjustment, the two order windows and the limitations of using fulfilled sales to estimate demand.
4. [Inspect the automated checks](tests/). Change a lead time or receipt date and predict which results should move before rerunning the tests.

### Where the code lives

| Question | Start here |
| --- | --- |
| What does an item look like? | [Types](src/types.ts) and [fictional data generator](src/dataset.ts) |
| Which assumption wins? | [Rule resolution](src/rules.ts) |
| How does a week of sales change a proposed order? | [Forecast and daily stock model](src/model.ts) |
| How do the views stay consistent? | [Report and PO comparison](src/report.ts), [Watchlist](src/watch.ts) and [drafts](src/purchasing.ts) |
| How does the interface explain the math? | [Charts](src/charts.ts), [item details](src/detail.ts) and [lessons](src/lessons.ts) |
| How do the delayed shipments affect a buying decision? | [Build the scenario](src/capstone.ts), [score an order](public/capstone-model.js) and [test the trade-offs](tests/capstone.test.ts) |
| How do I publish consistent downloads? | [Export the same source rows](scripts/export-data.ts), [package the kit](scripts/pack.py) and [verify the results](scripts/check_kit.py) |
| What happens when a learner changes a setting? | [Browser preferences](src/preferences.ts), [interface events](src/main.ts) and [browser tests](e2e/) |

The calculator accepts ordinary objects, so you can call it from a test or a Node prompt without starting the interface. The same daily balances drive the chart, PO comparisons and order suggestions.

## Run locally

Use Node.js 24 and npm. From a terminal, run the following commands and open the local URL Vite prints.

```sh
git clone https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis.git
cd Warehouse-SupplyChain-Analysis
npm ci
npm run dev
```

To run the calculation tests, type-check the project, build the static app and test the compiled interface, use the following commands.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:ui
```

To inspect the compiled build yourself, run `npm run preview`. The browser suite can also use an installed Chrome browser by setting the environment variable `LAB_BROWSER` to `chrome`.

### Maintainers

The student files are checked in. **Learners can skip this section.** To refresh them after changing the fictional data, use Node.js 24 and Python 3.11+ with SQLite serialization support. Review the authored [exercises](public/practice.js), [capstone](public/capstone.js), both Excel workbooks and answer keys against any new examples before publishing. Update the workbooks separately if their inputs change.

```sh
npm run kit:data
python scripts/pack.py
python scripts/check_kit.py
npm test
npm run build
npm run test:ui
```

The kit builder embeds the styles, data and scripts into two standalone HTML pages. It includes both workbooks, four CSVs, learner guides, the database and starter code. Worked scripts and the capstone debrief stay in the repository. [Cloudflare setup](docs/cloudflare.md) covers the static build and portfolio links.

## What the demo contains

Pinecrest Outfitters is imaginary. The [generator](src/dataset.ts) creates all 64 SKUs, eight product categories, suppliers, costs, 16,957 weekly observations and 61 open purchase order lines from invented inputs. A fixed seed makes the data reproducible. There is no customer table, private data connection, remote analytics service or upload route.

All calculations run in the browser. Bookmarks, rule overrides, draft orders and lesson progress use local storage on that site. Clearing site data resets the lab. No orders are sent. The downloadable CSV files contain practice data only.

The lab models one warehouse. A negative projection represents unmet demand. The model assumes scheduled receipts arrive in full and cannot measure sales lost during a stockout. All prices are illustrative USD per case. Treat the results as practice estimates.

Built by [GlassHouse97](https://github.com/GlassHouse97) with TypeScript and Vite. Ridgeline uses [DM Sans and Lucide](public/third-party-notices.txt), bundled locally.
