#!/usr/bin/env python3
"""Check that index.html, the manifest and the service worker point at files that exist."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def fail(msg: str) -> int:
    print(msg)
    return 1


def main() -> int:
    index = ROOT / "index.html"
    html = index.read_text(encoding="utf-8")
    if not html.lower().lstrip().startswith("<!doctype html>"):
        return fail("index.html is missing a doctype")
    if "DEMO" not in html or "Inventory Hound" not in html:
        return fail("index.html should identify itself as the Inventory Hound demo")

    missing: list[str] = []
    refs = set(re.findall(r'(?:src|href)="(\./[^"]+)"', html))
    manifest_path = ROOT / "manifest.webmanifest"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for icon in manifest.get("icons") or []:
            src = icon.get("src") or ""
            if src.startswith("./"):
                refs.add(src)
            elif src and not src.startswith(("http://", "https://", "data:")):
                refs.add("./" + src.lstrip("/"))
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    refs.update(re.findall(r'"(?:\./)([^"]+)"', sw))
    # normalize
    paths = []
    for ref in refs:
        ref = ref.split("?")[0].split("#")[0]
        if ref in {"./", ".", "./"}:
            paths.append(index)
            continue
        if ref.startswith("./"):
            paths.append(ROOT / ref[2:])
        else:
            paths.append(ROOT / ref)
    for path in sorted(set(paths)):
        if not path.exists():
            missing.append(str(path.relative_to(ROOT)))
    if missing:
        return fail("missing files referenced by the demo:\n  " + "\n  ".join(missing))

    print(f"OK: {len(set(paths))} referenced files exist.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
