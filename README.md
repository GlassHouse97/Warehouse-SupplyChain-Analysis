# Ridgeline · Supply Chain Lab

**An interactive warehouse replenishment project for analysts.** Built by [GlassHouse97](https://github.com/GlassHouse97) with TypeScript, Vite and a fictional outdoor equipment distributor.

A buyer has 135 cases of trail mugs available. Another 100 arrive in a month. The delivery looks big enough, but will it get there in time?

I spent months building inventory planning tools, and this is the question I kept coming back to. A total on a dashboard can hide several days of trouble. I built Ridgeline so a new analyst can follow a number back to the records, change an assumption and explain a buying decision to someone else.

[Run locally](#run-locally) · [Try the first case](#try-the-first-case) · [Build your own model](#build-your-own-model) · [Cloudflare setup](docs/cloudflare.md)

![Inventory watchlist with current stock status and projected stockouts with and without purchase orders](docs/images/watchlist.png)

## Try the first case

Open **Trail Mug** on the Watchlist. The lab opens on April 6, 2026 and keeps that date fixed so everyone can reproduce the same result.

1. **Check the count.** Of 150 cases on hand, 15 are committed. That leaves 135 available.
2. **Set a target.** Weekly pace is 20 cases. Two weeks of lead time, one base week and a 10% buffer on one week's pace give a target of 62.
3. **Trace the gap.** Stock falls below 62 on May 2. The 100 cases due May 6 restore coverage, leaving four days below target. The item still has stock on all four days.
4. **Make a recommendation.** Ask whether the shipment can arrive by May 2. If it cannot, compare a regular order of 7 cases with the 10 cases needed to protect the full eight-week window. The two orders cover different dates.

In **Item charts**, move the hypothetical delivery to May 6. A zero-case suggestion for the remaining window can coexist with a warning about an earlier gap. That distinction is the point of the exercise.

## Inside the lab

| Workspace | What you can do |
| --- | --- |
| Watchlist | Sort, filter, bookmark items and export the matching rows. Change the risk window from 1 to 26 weeks. |
| Item charts | Inspect signed movement, daily balances, safety, unrounded inputs and scheduled receipts. Try a different arrival date. |
| PO analysis | Compare balances at the estimated arrival date with and without each specific purchase order. |
| Order builder | Change quantities and requested dates, compare vendor totals and export a practice purchase order. |
| Planning rules | Set lead, order interval, sourcing, base weeks and buffer across the catalog or for a category, group, vendor or SKU. |
| Guided lessons | Work through five decisions with immediate feedback, calculations and links to the implementation. |
| Data explorer | Download the item, movement and receipt tables as CSV and check the analysis independently. |

![Guided exercise showing a four-day safety gap before a delivery](docs/images/lesson.png)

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

## What the demo contains

Pinecrest Outfitters is imaginary. The [generator](src/dataset.ts) creates all 64 SKUs, eight product categories, suppliers, costs, 16,957 weekly observations and 61 open purchase order lines from invented inputs. A fixed seed makes the data reproducible. There is no customer table, private data connection, remote analytics service or upload route.

All calculations run in the browser. Bookmarks, rule overrides, draft orders and lesson progress use local storage on that site. Clearing site data resets the lab. No orders are sent. The downloadable CSV files contain practice data only.

The lab models one warehouse. A negative projection represents unmet demand. The model assumes scheduled receipts arrive in full and cannot measure sales lost during a stockout. All prices are illustrative USD per case. Treat the results as practice estimates.

Ridgeline uses [DM Sans and Lucide](public/third-party-notices.txt), bundled locally.
