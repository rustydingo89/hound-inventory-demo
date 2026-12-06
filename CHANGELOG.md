# Changelog

## 0.2.0 - 2026-12-06

A polish and features pass after walking the demo as a user, on phones (375px and
414px), a tablet and a desktop.

### Added
- **Sort** menu options for quantity (low first), brand Z–A and MAP high first. The
  MAP, MSRP and Floor column headers now sort as well.
- **Filters in the URL.** Search, filters and sort are kept in `#/search?…`, so links,
  Back/Forward and reload keep the view.
- **Saved searches** (☆ Saved), shown on the dashboard. Three examples are included.
- **Low stock** toggle with a threshold, plus a Low stock card on the dashboard.
- **CSV export** of the whole current view. Customer view leaves out cost, landed
  cost, net profit and floor. Formula-like cells are made safe.
- **Import CSV**: load your own inventory file in the browser. It is kept in local
  storage only and never uploaded. Includes a sample template, column matching you
  can change, per-row error and warning reports, and switching between your data
  and the demo catalog.
- A "Clear all filters" button on empty results, and a clear error with a Reload
  button if the catalog fails to download.
- An update bar when a new version is available offline.
- Tests: unit tests (node:test) for filter, sort, URL state and CSV, Playwright
  end-to-end tests on desktop and a 375px phone, and both in CI.

### Fixed
- On phones, the rule that folds search filters also hid controls on other pages.
  You could not create, export or delete lists, and the Deals filters were hidden.
- If the browser blocks storage (some private modes or strict cookie settings), the
  app showed no results. It now runs without storage.
- The SKU and MFG P/N search modes were ignored.
- Clicking the MAP, MSRP or Floor column headers did nothing.
- On desktop, double-clicking a row could open the wrong item, because the compare
  bar appeared and pushed the rows down.
- The service worker served the app page in place of any failed file. It now does
  that for page loads only.
- Accessibility: labels on all controls, colour contrast, page landmarks, tab roles,
  heading order, keyboard-openable phone cards, focus moved into the item sheet,
  and Esc closes the Saved and Columns menus.

### Changed
- Faster first load. The 1 MB `data.js` that blocked the first paint is now plain JSON
  in `data/`. The rows load first and the rest loads when a page needs it. Scripts are
  deferred. Measured with Lighthouse on the local copy before deploy: mobile
  performance 66 → 98, desktop CLS 0.263 → 0.
- The phone header is more compact, and the results toolbar on desktop no longer wraps at
  1280px.
- The footer shows the version (v0.2.0).

## 0.1.0 - 2026-12-06

First public open-source release of the Inventory Hound fake-data demo
(app version 1.4.1).

- README, screenshots, MIT license, CI, and repository metadata
- The catalog is unchanged: distributors, stock, costs, SKUs, part numbers
  and UPCs are invented; product names and MSRPs are illustrative only
