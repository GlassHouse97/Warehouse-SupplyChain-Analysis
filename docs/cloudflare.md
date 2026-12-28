# Hosting Ridgeline on Cloudflare

The [Worker configuration](../wrangler.jsonc) serves the compiled `dist` directory. The app uses hash navigation and runs all calculations locally. A static deployment needs no application secrets, database, storage bindings or API.

## Check the build without publishing

Use Node.js 24 and run these commands at the repository root.

```sh
npm ci
npm test
npm run build
npx wrangler@4 deploy --dry-run
```

The dry run checks the Worker package locally. It does not create a public URL. Preview the compiled site with `npm run preview`.

## Publish when ready

For [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), connect this GitHub repository in the account that will own the site. Choose a new Worker and confirm the account and project name before deploying.

| Setting | Value |
| --- | --- |
| Worker name | `ridgeline-supply-chain-lab` |
| Production branch | `main` |
| Root | Repository root |
| Build command | `npm test && npm run build` |
| Deploy command | `npx wrangler@4 deploy` |
| Node version | 24 |
| Static files | `./dist`, configured in Wrangler |

With automatic builds enabled, subsequent pushes to the connected production branch publish a new version. Keep credentials outside the project.

Cloudflare's [static assets guide](https://developers.cloudflare.com/workers/static-assets/) explains how the build directory is served. The [header rules](../public/_headers) keep scripts and fonts local and cache fingerprinted assets.

## Connect a portfolio

Open the deployed address in a fresh private window. Check that the Watchlist shows 64 products, the first lesson accepts 135 cases, and exporting **History** downloads a CSV. Test the mobile menu and a direct visit to the lessons route. Choose the final domain before sharing links because browser progress belongs to that origin.

| Link destination | Append to the deployed origin |
| --- | --- |
| Interactive demo | `/#watchlist` |
| Case studies in the browser | `/practice.html` |
| $25,000 buying challenge | `/capstone.html` |
| Excel capstone | `/downloads/Ridgeline-Capstone.xlsx` |
| Full offline exercise kit | `/downloads/Ridgeline-Practice.zip` |
| Excel starter | `/downloads/Ridgeline-Starter.xlsx` |
| Start learning | `/#lessons` |
| Forecast walkthrough | `/#charts` |
| Practice data | `/#data` |

For a learning portfolio, link **Try the $25,000 challenge** to the capstone and add **Download the kit** beside it. Use the [unsolved challenge screenshot](images/capstone.png) as the thumbnail. Test a fresh download and open both extracted HTML pages offline before sharing.

> Two suppliers just delayed shipments. How would you spend $25,000 across seven products? I built an interactive warehouse planning lab where you can compare two orders, see which shortages remain and write a recommendation for a buyer. Start with four short cases or jump into the budget challenge.

Pair the demo link with [the source repository](https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis). The lab is designed for a dedicated origin and can be linked directly from a project card.

[Back to Ridgeline](../README.md)
