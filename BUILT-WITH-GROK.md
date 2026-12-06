# Built with Grok

This repository is the public **fake-data demo** of Inventory Hound, a shop-counter
inventory app. It is a static, offline-capable web app hosted on GitHub Pages.

A human maintainer set the goals and the rules, and decides what gets published.

## What can be verified

The demo site (HTML, CSS, JavaScript, service worker, brand assets, and a compressed
fake catalog) was first published on 24 October 2026 as a public GitHub Pages site.
The five original commits are in the history under the author
`Hound Demo <noreply@example.com>`. That author line does not match the
`rustydingo89` noreply address used on the other public Builders repos. History was
not rewritten; see the authors audit.

This documentation pass — the README, screenshots of the live demo, MIT license, CI
workflow and demo-data check, repository metadata, the v0.1.0 release, and the
profile README entry — was done by Grok Bot in a Linux sandbox with git, the GitHub
CLI, Python, and headless Chromium.

## What the catalog is

The bundled catalog in `data.js` is gzip+base64 JSON, decoded only in the browser.
It is built to look like a shop desk without using real shop data:

- Distributor names, stock, dealer and landed costs, shipping, SKUs, manufacturer
  part numbers and UPCs are invented. UPCs all use the internal `200070…` prefix.
- Product names, brands and models are real trademarks, used for illustration.
- MSRPs are rounded from public manufacturer sources and are not a price list.

CI runs `tools/check_demo_data.py` so a later change cannot quietly add an email,
a phone number, a real-looking UPC prefix, a known wholesaler name, or FastBound
references to the catalog.

## What was not done with Grok

- **No Grok API calls were made, and this demo does not call any.** It has no AI
  feature. It is a demo built and documented *with* Grok; it does not *use* Grok
  at runtime.
- **No Grok Build cloud agent was used** for this documentation pass. The work
  was done by Grok Bot on the box.
- **The original 24 October 2026 commits have no build log in this repo**, so this
  file does not claim a particular Grok tool or API was used to write the first
  version of the site.
- **The real Inventory Hound desktop app is not in this repository.** This is the
  public demo only. Orders, feeds and settings in the demo are inert, and the
  catalog is fake data.
