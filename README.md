# Inventory Hound (demo)

[![CI](https://github.com/rustydingo89/hound-inventory-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/rustydingo89/hound-inventory-demo/actions/workflows/ci.yml)

**[Live demo](https://rustydingo89.github.io/hound-inventory-demo/)** — a shop-counter inventory desk in the browser, running entirely on fake data.

Search a made-up catalog the way a small FFL would: by name, UPC or SKU, compare fictional distributors, see illustrative MAP and MSRP, and hide wholesale numbers before you turn the screen toward a customer. Nothing is sent anywhere. Lists and settings stay in your browser.

![Dashboard of the Inventory Hound demo](docs/screenshots/dashboard.png)

## What it is

This is a **public, fake-data demo** of Inventory Hound, a static, offline-capable web app (a PWA you can add to a phone's home screen). It is not connected to a real shop, a real distributor, or any live inventory feed.

The catalog has about 1,000 items across suppressors, handguns, long guns, NFA, accessories and ammo. You can:

- **Search and browse** by name, UPC, SKU, category, brand, caliber and distributor, including a browse-first view that does not require typing.
- **Compare sources** for an item: which fictional distributor has it, quantity, dealer cost, landed cost and shipping.
- **Price a quote** from MAP, MSRP and a suggested sell price, with net profit on the search cards.
- **Watch stock move** on the Changes, Deals, Backorders and Watchlist pages (all generated demo movement).
- **Switch to Customer view** to hide wholesale cost, net and floor before you show the screen to someone else.
- **Use light or dark theme**, and use the app offline after the first load (service worker).
- **Open Orders and Settings** to see what the real desk app looks like. Those screens are inert here: no logins, no connections, no feed pulls, and no order is ever placed. A "dry run" only shows the request it would have sent.

![Search results for “glock 19”](docs/screenshots/search.png)

![Item detail with fictional distributor sources](docs/screenshots/item.png)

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

The Settings screens still describe how a desktop build of Inventory Hound would store supplier logins (a chmod-600 file, macOS Keychain, and so on). That copy is leftover product UI. **This demo stores no credentials**, and those controls do not connect to anything.

## Run it locally

The live site is the same files as this repo, served by GitHub Pages from the `main` branch root. To run a local copy:

```bash
git clone https://github.com/rustydingo89/hound-inventory-demo
cd hound-inventory-demo
python3 -m http.server 8080
```

Then open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Use a local web server, not `file://` — the service worker and the demo API need `http` or `https`.

Optional checks, the same ones CI runs:

```bash
python3 tools/check_demo_data.py
node --check app.js && node --check demo-api.js && node --check orders.js && node --check settings.js && node --check sw.js && node --check data.js
```

## License

[MIT](LICENSE). Copyright (c) 2026 Rusty Dingo Arms LLC contributors.

## Built with Grok

See [BUILT-WITH-GROK.md](BUILT-WITH-GROK.md) for what Grok did, and what it did not.
