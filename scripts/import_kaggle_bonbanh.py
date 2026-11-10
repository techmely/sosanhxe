"""Enrich data/ from the Kaggle "Vietnam Automobile Dataset" (bonbanh.com listings, MIT licence).

https://www.kaggle.com/datasets/qucvinhdng/automobile-dataset  (download data.csv yourself; it is not committed)

The rows are classified ads, mostly USED cars, so asking prices are NEVER copied into price_listed_vnd.
What is taken, only when >= 80% of >= 5 listings of a model agree: origin (CKD/CBU), seats, fuel.
Models with >= MIN_LISTINGS listings that we do not have yet are added as price-less stubs
(needs_review, segment_inferred from new-car ad prices) - only when new-car ads from the newest model years exist.

Usage: python -m scripts.import_kaggle_bonbanh PATH/TO/data.csv [--dry-run]
"""
from __future__ import annotations

import csv
import json
import re
import statistics
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from crawler.core.normalizer import slugify
from scripts.import_giaxeoto_all import segment_by_price

ROOT = Path(__file__).resolve().parents[1]
DATASET_URL = "https://www.kaggle.com/datasets/qucvinhdng/automobile-dataset"
TODAY = date.today().isoformat()
MIN_LISTINGS = 15
BRAND_MAP = {"mercedes_benz": "mercedes-benz", "landrover": "land-rover", "rolls_royce": "rolls-royce"}
BODY_MAP = {"SUV": "suv", "Sedan": "sedan", "Crossover": "cuv", "Hatchback": "hatchback", "Bán tải / Pickup": "pickup",
            "Van/Minivan": "mpv", "Convertible/Cabriolet": "coupe", "Coupe": "coupe"}
FUEL_MAP = {"Xăng": "xang", "Dầu": "dau", "Hybrid": "hybrid", "Điện": "dien"}
# Price bands cannot tell a C-Class from an S-Class, so no price-inferred segment is guessed for these brands.
LUXURY = {"mercedes-benz", "bmw", "audi", "lexus", "land-rover", "porsche", "mini", "volvo", "bentley", "rolls-royce", "jeep"}
POWERTRAIN = {"xang": "ice", "dau": "ice", "hybrid": "hev", "dien": "bev"}


def key(s: str, brand: str) -> str:
    k = re.sub(r"[^a-z0-9]", "", s.lower())
    b = re.sub(r"[^a-z0-9]", "", brand.lower())
    return k[len(b):] if k.startswith(b) and len(k) > len(b) else k


def money(raw: str) -> int | None:
    t = raw.lower()
    ty = re.search(r"(\d+)\s*tỷ", t)
    tr = re.search(r"(\d+)\s*triệu", t)
    if not (ty or tr):
        return None
    return (int(ty.group(1)) * 1_000_000_000 if ty else 0) + (int(tr.group(1)) * 1_000_000 if tr else 0)


def consensus(values: list, min_n: int = 5, share: float = 0.8):
    values = [v for v in values if v is not None]
    if len(values) < min_n:
        return None
    v, n = Counter(values).most_common(1)[0]
    return v if n / len(values) >= share else None


def load_rows(path: Path):
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for r in csv.DictReader(path.open(encoding="utf-8")):
        m = re.match(r"https://bonbanh\.com/xe-([a-z0-9_]+)-([a-z0-9_.]+?)-", r["Link"])
        if not m:
            continue
        brand = BRAND_MAP.get(m.group(1), m.group(1).replace("_", "-"))
        seats = re.match(r"(\d+)", r["Số chỗ ngồi:"] or "")
        fuel = FUEL_MAP.get((r["Động cơ:"] or "").split(" ")[0])
        year = re.match(r"(\d{4})", r["Năm sản xuất:"] or "")
        groups[(brand, m.group(2))].append({
            "name": re.sub(r"\s*-\s*\d{4}\s*$", "", r["Name"]).strip(),
            "new": r["Condition"].strip() == "Xe mới",
            "price": money(r["Price"]), "year": int(year.group(1)) if year else None,
            "origin": {"Lắp ráp trong nước": "CKD", "Nhập khẩu": "CBU"}.get(r["Xuất xứ:"]),
            "body": BODY_MAP.get(r["Kiểu dáng:"]), "seats": int(seats.group(1)) if seats else None, "fuel": fuel,
        })
    return groups


def display_name(rows: list[dict], brand_name: str) -> str:
    seqs = [r["name"].split() for r in rows if r["name"]]
    prefix: list[str] = []
    for words in zip(*seqs):
        if len(set(words)) == 1:
            prefix.append(words[0])
        else:
            break
    prefix = [w for i, w in enumerate(prefix) if not (i > 0 and re.match(r"^\d\.\d", w))]
    while prefix and prefix[-1].upper() in {"AT", "MT", "CVT", "DCT", "AMT", "2WD", "4WD", "AWD", "4X2", "4X4"}:
        prefix.pop()
    name = " ".join(prefix).strip()
    name = re.sub(r"^(mercedes[ -]?benz|land ?rover|rolls[ -]?royce|vinfast)\s+", "", name, flags=re.I)
    name = re.sub(rf"^{re.escape(brand_name)}\s+", "", name, flags=re.I)
    return f"{brand_name} {name}".strip()


def main(path: Path, dry: bool) -> int:
    groups = load_rows(path)
    brands_path = ROOT / "data" / "brands.json"
    brands = json.loads(brands_path.read_text(encoding="utf-8"))
    brand_ids = {b["id"] for b in brands}
    newest = max((r["year"] for rows in groups.values() for r in rows if r["year"]), default=0)
    brand_name = {b["id"]: b["name"] for b in brands}
    known_brands = set(brand_ids)

    model_dir = ROOT / "data" / "models"
    catalog_path = model_dir / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    files = {p: json.loads(p.read_text(encoding="utf-8")) for p in model_dir.glob("*/*.json")}
    existing = [(m, None) for m in catalog] + [(m, p) for p, m in files.items()]
    index = {(m["brand_id"], key(m["id"], m["brand_id"])): m for m, _ in existing}
    src = {"field_group": "model_meta", "url": DATASET_URL, "crawled_at": TODAY, "method": "html"}

    enriched = 0
    added: list[str] = []
    segments_path = ROOT / "data" / "segments.json"
    segments = json.loads(segments_path.read_text(encoding="utf-8"))
    seg_ids = {s["id"] for s in segments}
    for (brand, slug), rows in sorted(groups.items()):
        if brand not in known_brands:
            continue
        model = index.get((brand, key(slug, brand)))
        if model:
            origin = consensus([r["origin"] for r in rows])
            seats = consensus([r["seats"] for r in rows])
            fuel = consensus([r["fuel"] for r in rows])
            changed = False
            if origin and model.get("origin") is None:
                model["origin"] = origin
                changed = True
            for y in model["model_years"]:
                for v in y["variants"]:
                    touched = False
                    dims = v["specs"].setdefault("dimensions", {})
                    engine = v["specs"].setdefault("engine", {})
                    if seats and dims.get("seats") is None:
                        dims["seats"] = seats
                        touched = True
                    if fuel and engine.get("fuel") is None and len(model["powertrain_types"]) == 1:
                        engine["fuel"] = fuel
                        touched = True
                    if touched:
                        v["sources"].append(dict(src))
                        changed = True
            enriched += changed
            continue
        if len(rows) < MIN_LISTINGS or brand in LUXURY:
            continue
        body = consensus([r["body"] for r in rows], min_n=5, share=0.6)
        if not body:
            continue
        top_year = max(r["year"] for r in rows if r["year"])
        # Only models still sold new: the listings must include new-car ads from the newest model years,
        # and the segment is inferred from those new-car prices (used prices would distort it).
        if top_year < newest - 1:
            continue  # no recent model years -> probably not sold any more
        fresh = [r for r in rows if r["new"] and r["year"] and r["year"] >= top_year - 1 and r["price"]]
        if not fresh:
            continue
        seg = segment_by_price(body, int(statistics.median(r["price"] for r in fresh)))
        if seg["id"] not in seg_ids:
            segments.append({"id": seg["id"], "label": seg["segment_label"], "segment": seg["segment"], "body_type": body})
            seg_ids.add(seg["id"])
        name = display_name(rows, brand_name[brand])
        mid = slugify(name)
        if (brand, key(mid, brand)) in index or mid in {m["id"] for m, _ in existing} or mid in added:
            continue
        fuel = consensus([r["fuel"] for r in rows])
        specs = {"dimensions": {"seats": consensus([r["seats"] for r in rows])}}
        if fuel:
            specs["engine"] = {"fuel": fuel}
        year = top_year
        new_model = {
            "id": mid, "brand_id": brand, "name": name, "body_type": body, "segment": seg["segment"],
            "segment_label": seg["segment_label"], "segment_inferred": True,
            "origin": consensus([r["origin"] for r in rows]), "origin_country": None,
            "powertrain_types": [POWERTRAIN[fuel]] if fuel else ["ice"],
            "status": "on_sale", "needs_review": True,
            "model_years": [{"year": year, "generation": None, "facelift": False, "launch_date_vn": None, "images": [], "variants": [{
                "id": f"{mid}-{year}", "name": name.removeprefix(brand_name[brand]).strip() or name, "year": year,
                "price_listed_vnd": None, "price_updated_at": None, "price_source_url": None, "promotion_note": None,
                "needs_review": True, "specs": specs, "sources": [dict(src)],
            }]}],
        }
        added.append(mid)
        if not dry:
            p = model_dir / brand / f"{mid.removeprefix(brand + '-')}.json"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(new_model, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"add {mid}: {name} [{body}, {seg['id']}, {new_model['status']}] from {len(rows)} listings")
    if not dry:
        for p, m in files.items():
            p.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        brands_path.write_text(json.dumps(brands, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        segments_path.write_text(json.dumps(sorted(segments, key=lambda s: s["id"]), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nenriched {enriched} existing models; added {len(added)} models")
    return 0


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    sys.exit(main(Path(args[0]), "--dry-run" in sys.argv))
