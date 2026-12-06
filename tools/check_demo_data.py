#!/usr/bin/env python3
"""Fail CI if the bundled demo catalog looks like real shop or feed data."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

ALLOWED_DISTS = {
    "Acme Outdoor Supply",
    "Blue Peak Distributors",
    "Iron Horse Wholesale",
    "Lakeside Dealer Supply",
    "Northwind Sporting Wholesale",
    "Prairie State Outfitters",
    "Red Rock Trade Supply",
    "Summit Firearms Distributing",
}

# Well-known wholesaler / bound-book names that must not appear in the catalog.
FORBIDDEN = [
    "lipsey",
    "davidson",
    "sports south",
    "sportssouth",
    "zander",
    "bill hicks",
    "chattanooga shooting",
    "camfour",
    "ellett",
    "mge wholesale",
    "ampell",
    "kinsey",
    "iron valley",
    "amchar",
    "interstate arms",
    "fastbound",
    "silencer shop",
    "capitol armory",
    "thess",
    "wp-admin",
]

UPC_PREFIX = "2000"
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
# North American-style numbers, but skip identifiers like PO-261024-0512.
PHONE_RE = re.compile(
    r"(?<![\w-])(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}(?![\w-])"
)


def load_catalog() -> dict:
    """Every data/*.json file the demo loads, in one dict for checking."""
    data: dict = {}
    for name in ("core", "changes", "products", "deals", "dchanges"):
        path = ROOT / "data" / f"{name}.json"
        if not path.exists():
            sys.exit(f"missing {path.relative_to(ROOT)}")
        part = json.loads(path.read_text(encoding="utf-8"))
        if name == "core":
            data.update(part)
        else:
            data[name] = part
    return data


def main() -> int:
    errors: list[str] = []
    data = load_catalog()
    rows = data.get("rows") or []
    if len(rows) < 100:
        errors.append(f"expected a sizable fake catalog, got {len(rows)} rows")

    dists = {row.get("best_dist") for row in rows}
    unexpected = dists - ALLOWED_DISTS - {None, ""}
    if unexpected:
        errors.append(f"unexpected distributor names: {sorted(unexpected)}")

    upcs = [str(row.get("upc") or "") for row in rows]
    bad_upc = [u for u in upcs if not u.startswith(UPC_PREFIX) or not u.isdigit() or len(u) != 12]
    if bad_upc:
        errors.append(
            f"{len(bad_upc)} UPCs are not invented 12-digit 2000… values "
            f"(examples: {bad_upc[:5]})"
        )

    skus = [row.get("best_item") or "" for row in rows] + [s for row in rows for s in row.get("skus") or []]
    if any(not re.fullmatch(r"[A-Z]{2}[A-Z0-9&]{1,6}-\d{4}", s) for s in skus):
        errors.append("distributor SKUs are not in the invented DIST+brand-0000 pattern")

    blob = json.dumps(data)
    lower = blob.lower()
    emails = sorted(set(EMAIL_RE.findall(blob)))
    if emails:
        errors.append(f"emails in catalog: {emails}")
    phones = sorted(set(PHONE_RE.findall(blob)))
    if phones:
        errors.append(f"phone-like numbers in catalog: {phones}")
    urls = sorted(set(re.findall(r"https?://[^\"\\s]+", blob)))
    if urls:
        errors.append(f"URLs in catalog: {urls}")
    for needle in FORBIDDEN:
        if needle in lower:
            errors.append(f"forbidden string present: {needle!r}")

    if errors:
        print("Demo data check failed:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(
        f"OK: {len(rows)} rows, {len(ALLOWED_DISTS)} fictional distributors, "
        f"all UPCs start with {UPC_PREFIX}, no emails/phones/URLs."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
