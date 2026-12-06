#!/usr/bin/env python3
"""One-time migration (v0.2.0): split the legacy data.js (gzip+base64 JSON) into plain JSON files.

data/core.json     - first screen: search rows, recorded API answers, per-item history, sample CSV.
data/changes.json  - the Dashboard's recent changes list.
data/products.json - per-item distributor sources and tiles (loaded when a product is opened).
data/deals.json    - Deals page lists.
data/dchanges.json - Changes page lists.

GitHub Pages gzips JSON on the wire, so plain JSON is smaller than base64'd gzip, the page can paint
before anything big arrives, and phones only parse what the screen in front of them needs.
Usage: python3 tools/split_data.py path/to/legacy-data.js
The JSON files are the source of truth from v0.2.0 on; this script is kept to show how they were made.
"""
from __future__ import annotations

import base64
import gzip
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def dump(name: str, obj) -> None:
    (ROOT / "data" / f"{name}.json").write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")


def main(argv: list[str]) -> int:
    src = Path(argv[1]) if len(argv) > 1 else ROOT / "data.js"
    m = re.search(r'DEMO_DATA_Z="([^"]+)"', src.read_text(encoding="utf-8"))
    if not m:
        print(f"{src} has no DEMO_DATA_Z")
        return 1
    d = json.loads(gzip.decompress(base64.b64decode(m.group(1))))
    dists = d["rec"]["/api/meta"]["dists"]
    di = {n: i for i, n in enumerate(dists)}
    events = {}
    for r in d["rows"]:
        p = d["products"][str(r["gid"])]
        # compact per-distributor quantities so the Distributor filter works without products.json
        r["dq"] = [[di[s["dist"]], s["qty"]] for s in p["sources"] if s.get("qty") is not None]
        # every distributor item # for this product, so SKU search finds any source, not just the best one
        r["skus"] = sorted({s["item_no"] for s in p["sources"] if s.get("item_no")} - {r.get("best_item")})
        if p.get("events"):
            events[str(r["gid"])] = p["events"]
    products = {gid: {k: v for k, v in p.items() if k in ("sources", "photos", "tiles", "fee")} for gid, p in d["products"].items()}
    (ROOT / "data").mkdir(exist_ok=True)
    dump("core", {"version": d["version"], "built": d["built"], "rec": d["rec"], "rows": d["rows"], "events": events,
                  "sample_csv": d["sample_csv"], "dlabels": d["dlabels"]})
    dump("changes", d["changes"])
    dump("products", products)
    dump("deals", d["deals"])
    dump("dchanges", d["dchanges"])
    print("wrote data/core.json, changes.json, products.json, deals.json, dchanges.json")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
