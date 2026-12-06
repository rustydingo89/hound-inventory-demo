# Inventory Hound (demo)

[![CI](https://github.com/rustydingo89/hound-inventory-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/rustydingo89/hound-inventory-demo/actions/workflows/ci.yml)

**[Live demo](https://rustydingo89.github.io/hound-inventory-demo/)** — a shop-counter inventory desk in the browser, running entirely on fake data.

Search a made-up catalog the way a small FFL would: by name, UPC or SKU, compare fictional distributors, see illustrative MAP and MSRP, and hide wholesale numbers before you turn the screen toward a customer. Nothing is sent anywhere. Lists and settings stay in your browser.

![Dashboard of the Inventory Hound demo](docs/screenshots/dashboard.png)

## What it is

This is a **public, fake-data demo** of Inventory Hound, a static, offline-capable web app (a PWA you can add to a phone's home screen). It is not connected to a real shop, a real distributor, or any live inventory feed.

The catalog has 1,036 items across suppressors, handguns, long guns, NFA, accessories and ammo. You can:

- **Search and browse** by name, UPC, SKU or manufacturer part number, and filter by category, brand, caliber, action, thread, distributor and price. Use `+word` and `-word` to require or exclude words.
- **Sort** by price, landed cost, net profit, quantity, number of sources, MAP, MSRP, brand or title, from the menu or by clicking a column header.
- **Share or bookmark a view.** Every filter and sort lives in the address bar, so a link, Back, Forward and reload all keep the view.
- **Save searches** with ☆ Saved. They show on the dashboard. Three examples are included.
- **See low stock**: a toggle with a threshold (≤ 1 to ≤ 25). An imported item's own "Reorder at" quantity beats the threshold. The dashboard has a Low stock card.
- **Export the current view as CSV.** You get every row of the view, not just the page on screen. In Customer view the export leaves out cost, landed cost, net profit and floor. Cells that would start a spreadsheet formula are made safe.
- **Import your own CSV** (Import CSV tab). The file is read in your browser and kept in its local storage. It is never uploaded. A sample template is included. Columns are matched automatically and you can change the matching. Bad rows are reported, not silently dropped. You can switch between your inventory and the demo catalog at any time, or remove your data.
- **Compare sources** for an item: which fictional distributor has it, quantity, dealer cost, landed cost and shipping.
- **Price a quote** from MAP, MSRP and a suggested sell price, with net profit on the search cards.
- **Watch stock move** on the Changes, Deals, Backorders and Watchlist pages (all generated demo movement).
- **Switch to Customer view** to hide wholesale cost, net and floor before you show the screen to someone else.
- **Use it on a phone.** It has a phone layout with a bottom tab bar and can be added to the home screen. After the first visit it works offline, and it offers a reload when a new version is out.
- **Use light or dark theme**, and the keyboard: `/` focuses search, and Esc closes sheets and menus.
- **Open Orders and Settings** to see what the real desk app looks like. Those screens are inert here: no logins, no connections, no feed pulls, and no order is ever placed. A "dry run" only shows the request it would have sent.

| Search for “glock 19” | Phone |
| --- | --- |
| ![Search results for “glock 19” with distributor sources](docs/screenshots/search.png) | ![Phone layout: suppressors sorted by price](docs/screenshots/mobile-search.png) |

![Low stock view with saved searches open](docs/screenshots/low-stock-saved.png)

![Item detail with fictional distributor sources](docs/screenshots/item.png)

![Importing the sample CSV template](docs/screenshots/import.png)

## What's fake, and what isn't

| In this repo | What it is |
| --- | --- |
| Distributors | Invented names (Acme Outdoor Supply, Northwind Sporting Wholesale, and six others). Not real wholesalers. |
| Stock quantities, dealer cost, landed cost, shipping | Invented. |
| SKUs, manufacturer part numbers, UPCs | Invented. Every UPC uses the internal `200070…` prefix, not a real GS1 company prefix. |
| Product names, brands and models | Real, well-known firearms-industry names, used only to make the demo recognizable. |
| MSRPs (and MAP where shown) | Rounded from public manufacturer sources, for illustration only. Not a price list. |
| The store, invoices, POs, customers | Invented. Sample drafts use names like "Sample Customer". |

Brands are trademarks of their owners. This project is not affiliated with them. Do not treat anything in the demo as a real quote, a real cost, or a real stock figure.

**Settings and Orders are inert.** In this demo, settings are stored only in your browser; no real credentials are used, and no order is ever placed.

## Run it locally

The live site is the same files as this repo, served by GitHub Pages from the `main` branch root. There is no build step. To run a local copy:

```bash
git clone https://github.com/rustydingo89/hound-inventory-demo
cd hound-inventory-demo
npm run serve            # http://127.0.0.1:8083/ (gzip, like Pages)
# or: python3 -m http.server 8080
```

Use a local web server, not `file://`. The service worker and the demo API need `http` or `https`.

### How it fits together

| File | Role |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The UI. Hash routes like `#/search?cat=handgun&sort=price`. |
| `demo-api.js` | Answers the app's `/api/*` requests in the browser, so there is no server. |
| `lib.js` | Pure helpers for search, filter, sort, URL state, CSV export and import. Shared by the app and the unit tests. |
| `data/core.json` | The catalog rows, loaded first. |
| `data/products.json`, `changes.json`, `deals.json`, `dchanges.json` | Item detail and demo movement. Fetched only when a page needs them. |
| `sw.js` | Offline cache. Bump `CACHE` together with the version in `package.json`. |
| `tools/check_demo_data.py` | Fails CI if the catalog gains an email, phone, URL, real-looking UPC prefix, known wholesaler name or FastBound reference. |

### Tests

```bash
npm ci
npx playwright install chromium
npm test                 # unit tests (node:test): filter, sort, URL state, CSV out and in, static checks
npm run test:e2e         # Playwright: desktop and 375px phone
BASE_URL=https://rustydingo89.github.io/hound-inventory-demo/ npx playwright test   # same suite against the live site
python3 tools/check_demo_data.py
```

CI runs all three on every push and pull request.

## Roadmap

What's next, and what shipped each week: [ROADMAP.md](ROADMAP.md). Fixes and features land weekly with tests.

## License

[MIT](LICENSE). Copyright (c) 2026 Rusty Dingo Arms LLC contributors.

## Built with Grok

See [BUILT-WITH-GROK.md](BUILT-WITH-GROK.md) for what Grok did, and what it did not.
