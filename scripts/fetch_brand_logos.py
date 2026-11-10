"""Collect brand logos into public/brands/{id}.svg and update data/brands.json `logo`.

Sources: simple-icons (CC0 files; the marks themselves stay trademarks of their owners and are used
only to identify the brand) and, for brands simple-icons dropped, Wikimedia Commons SVGs
(license + page URL recorded in public/brands/CREDITS.json).
Usage: python -m scripts.fetch_brand_logos
"""
from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "node_modules" / "simple-icons"
OUT = ROOT / "public" / "brands"
UA = {"User-Agent": "SoSanhXe/1.0 (https://github.com/techmely/sosanhxe)"}
SIMPLE = {"toyota": "toyota", "hyundai": "hyundai", "kia": "kia", "mazda": "mazda", "honda": "honda", "ford": "ford",
          "mitsubishi": "mitsubishi", "nissan": "nissan", "suzuki": "suzuki", "peugeot": "peugeot", "volkswagen": "volkswagen",
          "mg": "mg", "subaru": "subaru", "skoda": "skoda", "audi": "audi", "bmw": "bmw", "volvo": "volvo", "porsche": "porsche", "mini": "mini"}
COMMONS = {"vinfast": "VinFast logo (simple variant).svg", "isuzu": "Isuzu.svg", "byd": "BYD Auto Logo.svg", "lexus": "Lexus Logo.svg",
           "mercedes-benz": "Mercedes-Benz Logo 2010.svg", "land-rover": "Land Rover 2023.svg", "gac": "GAC Group logo.svg"}


def get(url: str) -> bytes:
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    meta = json.loads((ICONS / "data" / "simple-icons.json").read_text(encoding="utf-8")) if (ICONS / "data" / "simple-icons.json").exists() else []
    hexes = {re.sub(r"[^a-z0-9]", "", i["title"].lower()): i.get("hex") for i in meta}
    credits: dict[str, dict] = {}
    got: set[str] = set()
    for bid, slug in SIMPLE.items():
        svg = (ICONS / "icons" / f"{slug}.svg").read_text(encoding="utf-8")
        color = hexes.get(re.sub(r"[^a-z0-9]", "", slug)) or "111827"
        svg = svg.replace("<svg ", f'<svg fill="#{color}" ', 1) if "fill=" not in svg.split(">")[0] else svg
        (OUT / f"{bid}.svg").write_text(svg, encoding="utf-8")
        credits[bid] = {"source": "simple-icons", "license": "CC0-1.0", "url": f"https://simpleicons.org/?q={slug}"}
        got.add(bid)
    for bid, title in COMMONS.items():
        try:
            api = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
                "action": "query", "titles": f"File:{title}", "prop": "imageinfo", "iiprop": "url|extmetadata", "format": "json"})
            page = next(iter(json.loads(get(api))["query"]["pages"].values()))
            info = page["imageinfo"][0]
            lic = info["extmetadata"].get("LicenseShortName", {}).get("value", "")
            (OUT / f"{bid}.svg").write_bytes(get(info["url"]))
            credits[bid] = {"source": "Wikimedia Commons", "license": lic, "url": info["descriptionurl"]}
            got.add(bid)
        except Exception as exc:  # noqa: BLE001
            print(f"skip {bid}: {exc}")
    (OUT / "CREDITS.json").write_text(json.dumps(credits, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    path = ROOT / "data" / "brands.json"
    brands = json.loads(path.read_text(encoding="utf-8"))
    for b in brands:
        b["logo"] = f"brands/{b['id']}.svg" if b["id"] in got else None
    path.write_text(json.dumps(brands, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("logos:", sorted(got), "missing:", [b["id"] for b in brands if b["id"] not in got])


if __name__ == "__main__":
    main()
