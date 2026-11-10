"""Import every model page of giaxeoto.vn that belongs to a brand already in data/brands.json.

Source list comes from the site's own sitemap-products.xml. Third-party aggregator: every record
keeps its page URL + crawl date, is flagged needs_review, and unknown values stay null.
Body type comes from the page ("Kiểu xe"/title); the segment is inferred from body type + length
(config/segments.yaml) and flagged segment_inferred. Models without a clear body type or length are skipped.

Usage: python -m scripts.import_giaxeoto_all [--limit N] [--dry-run] [--brand id,id]
"""
from __future__ import annotations

import html as htmllib
import json
import re
import sys
import unicodedata
from datetime import date
from pathlib import Path

import yaml
from selectolax.lexbor import LexborHTMLParser

from crawler.core.http import HttpClient
from crawler.core.normalizer import slugify
from scripts.import_giaxeoto import spec_for

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://giaxeoto.vn"
TODAY = date.today().isoformat()
# Trim-level pages that repeat a base model already imported (same price list): not separate models.
SKIP_PAGES = {
    "ford/ranger-xl", "ford/ranger-xls", "ford/ranger-raptor", "ford/ranger-wildtrak", "ford/everest-wildtrak",
    "ford/territory-sport", "mitsubishi/xforce-ultimate", "mitsubishi/triton-glx", "mitsubishi/xpander-cross",
    "hyundai/stargazer-x", "hyundai/i10-sedan",
}
# The page text of these mentions another body style (e.g. "Coupe") more often than the real one.
BODY_OVERRIDE = {"audi-q8": "suv", "honda-civic-type-r": "hatchback", "porsche-718-boxster": "coupe", "porsche-718-cayman": "coupe", "porsche-911-carrera": "coupe", "porsche-911-targa": "coupe", "porsche-taycan-cross-turismo": "suv"}
# Older-style pages ("...-NNN.html") that the sitemap lists outside /brand/model: (brand, slug, path, display name or None).
EXTRA_PAGES = [
    ("bmw", "x3", "danh-gia-bmw-x3-moi-236.html", None),
    ("bmw", "320i", "bmw-320i-thong-so-ky-thuat-hinh-anh-gia-ban-246.html", None),
    ("bmw", "330i", "bmw-330i-thong-so-ky-thuat-hinh-anh-gia-ban-397.html", None),
    ("bmw", "520i", "bmw-520i-406.html", None),
    ("bmw", "530i", "danh-gia-bmw-530i-moi-nhat-214.html", None),
    ("bmw", "735i", "bmw-735i-1307.html", None),
    ("bmw", "i7", "bmw-i7-xdrive60-1159.html", "BMW i7"),
    ("porsche", "718-boxster", "porsche-718-boxster-486.html", None),
    ("porsche", "718-cayman", "porsche-718-cayman-487.html", None),
    ("porsche", "911-carrera", "porsche-911-carrera-1-489.html", "Porsche 911 Carrera"),
    ("porsche", "911-targa", "porsche-911-targa-495.html", None),
    ("porsche", "taycan-cross-turismo", "porsche-taycan-cross-turismo-729.html", None),
]
POWERTRAIN_OVERRIDE = {"bmw-i7": ["bev"], "byd-sealion-6": ["phev"], "porsche-cayenne": ["ice", "phev"], "porsche-panamera": ["ice", "phev"], "porsche-taycan": ["bev"], "porsche-taycan-cross-turismo": ["bev"]}
BODY_WORDS = [
    ("bán tải", "pickup"), ("pickup", "pickup"), ("crossover", "cuv"), ("cuv", "cuv"), ("hatchback", "hatchback"),
    ("sedan", "sedan"), ("minivan", "mpv"), ("mpv", "mpv"), ("đa dụng", "mpv"), ("suv", "suv"), ("coupe", "coupe"),
]


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", re.sub(r"\s+", " ", htmllib.unescape(s))).strip()


def load_segment_rules() -> list[dict]:
    return yaml.safe_load((ROOT / "config" / "segments.yaml").read_text(encoding="utf-8"))["rules"]


def infer_segment(body: str, length: int | None, rules: list[dict]):
    if length is None:
        return None
    for r in rules:
        if r["body_type"] == body and r["min_length_mm"] <= length <= r["max_length_mm"]:
            return r
    return None


BODY_LABEL = {"sedan": "Sedan", "hatchback": "Hatchback", "suv": "SUV", "cuv": "CUV", "mpv": "MPV", "pickup": "Bán tải", "van": "Van", "coupe": "Coupe"}


def segment_by_price(body: str, min_price: int) -> dict | None:
    """Fallback when the page has no dimensions: coarse price bands (VND). Flagged segment_inferred."""
    if body in {"pickup", "van", "coupe"}:
        letter = "D"
    else:
        letter = next(letter_ for letter_, cap in (("A", 450e6), ("B", 700e6), ("C", 1_000e6), ("D", 1_800e6), ("E", 1e18)) if min_price < cap)
    return {"id": f"{body}-hang-{letter.lower()}", "segment": letter, "segment_label": f"{BODY_LABEL[body]} hạng {letter}"}


def body_from(text: str) -> str | None:
    low = text.lower()
    for word, body in BODY_WORDS:
        if word in low:
            return body
    return None


def parse_price(raw: str) -> int | None:
    raw = raw.strip()
    if not re.fullmatch(r"\d{1,4}(?:[.,]\d{3})?(?:[.,]\d+)?", raw):
        return None
    m = re.fullmatch(r"(\d)[.,](\d{3})", raw)
    if m:  # 1.299 -> 1299 (triệu)
        value = int(m.group(1) + m.group(2))
    else:
        value = float(raw.replace(",", "."))
    price = int(round(value * 1_000_000))
    return price if 100_000_000 <= price <= 30_000_000_000 else None


def table_rows(table) -> list[list[str]]:
    return [[nfc(c.text(separator=" ")) for c in r.css("th, td")] for r in table.css("tr")]


def body_by_frequency(page: str) -> str | None:
    text = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", page, flags=re.S).lower()
    counts: dict[str, int] = {}
    for word, body in BODY_WORDS:
        counts[body] = counts.get(body, 0) + len(re.findall(rf"(?<![a-z]){re.escape(word)}(?![a-z])", text))
    body, n = max(counts.items(), key=lambda kv: kv[1])
    return body if n >= 2 else None


def parse_page(page: str):
    tree = LexborHTMLParser(page)
    h1 = nfc(tree.css_first("h1").text()) if tree.css_first("h1") else ""
    prices: list[tuple[str, int]] = []
    spec_cols: dict[str, list[tuple[str, str]]] = {}
    for table in tree.css("table"):
        rows = table_rows(table)
        if not rows or not rows[0]:
            continue
        head = rows[0][0].lower()
        hdr = next((i for i, r in enumerate(rows[:3]) if r and r[0].lower().startswith("phiên bản") and not r[0].lower().startswith("phiên bản xe") and len(r) > 1), None)
        if not prices and hdr is not None and "giá" in " ".join(" ".join(r) for r in rows[:3]).lower():
            for r in rows[hdr + 1:]:
                if len(r) >= 2 and re.search(r"[A-Za-z]", r[0]) and not r[0].lower().startswith(("hà nội", "tp")):
                    p = next((x for x in (parse_price(c) for c in r[1:]) if x), None)
                    if p:
                        prices.append((r[0], p))
        elif not spec_cols and (head.startswith(("thông số", "phiên bản xe")) and len(rows[0]) > 1):
            cols = rows[0][1:]
            spec_cols = {c: [(r[0], r[i + 1]) for r in rows[1:] if len(r) > i + 1] for i, c in enumerate(cols)}
    if not prices:
        prices = text_prices(tree)
    return h1, prices, spec_cols


TEXT_PRICE = re.compile(
    r"Giá xe\s+([^:.]{3,70}?)(?:\s+(?:tại Việt Nam|mới nhất))?\s*:\s*(?:từ\s+)?(\d{1,4}(?:[.,]\d{1,3})?)\s*(tỷ|triệu)(?!\s*(?:Rp|IDR|baht|USD|RM|THB|AUD|MYR|NDT|CNY|Yên|JPY))", re.I)


def text_prices(tree) -> list[tuple[str, int]]:
    """Pages without a price table state prices as phrases like "Giá xe Audi Q5: 2,390 tỷ VNĐ"; one variant per distinct name.
    Prices quoted in another currency ("271,9 triệu Rp") are not Vietnamese prices and are ignored."""
    out: dict[str, int] = {}
    body = tree.body
    text = nfc(body.text(separator=" ") if body else "")
    for m in TEXT_PRICE.finditer(text):
        num = float(m.group(2).replace(",", "."))
        price = int(round(num * (1_000_000_000 if m.group(3).lower() == "tỷ" else 1_000_000)))
        if 100_000_000 <= price <= 30_000_000_000:
            out.setdefault(m.group(1).strip(), price)
    return list(out.items())


def model_name(h1: str, slug_guess: str) -> str:
    t = re.sub(r"^(Chi tiết|Giá xe|Giá)\s+", "", h1)
    t = re.split(r"\s+(?:kèm|lăn|và|\(|[-–])|\s+(?:19|20)\d\d\b", t)[0].strip()
    return t or slug_guess


def norm_key(s: str) -> str:
    s = re.sub(r"\(.*?\)", "", s.lower())
    return re.sub(r"[^a-z0-9]+", "", s)


def column_for(vname: str, cols: dict) -> list | None:
    k = norm_key(vname)
    exact = [c for c in cols if norm_key(c) == k]
    if len(exact) == 1:
        return cols[exact[0]]
    part = [c for c in cols if norm_key(c) and (norm_key(c) in k or k in norm_key(c))]
    return cols[part[0]] if len(part) == 1 else None


def powertrain(text: str, brand: str) -> list[str]:
    low = text.lower()
    if re.search(r"phev|plug-in", low):
        return ["phev"]
    if re.search(r"hybrid|hev", low):
        return ["hev"]
    if re.search(r"\bev\b|điện|electric|\bvf ?\d|atto|seal|dolphin|\bhan\b|emkoo ev|aion", low) or brand == "vinfast":
        return ["bev"]
    return ["ice"]


def main(limit: int | None, dry: bool, only: set[str] | None = None) -> int:
    brands = {b["id"] for b in json.loads((ROOT / "data" / "brands.json").read_text(encoding="utf-8"))}
    rules = load_segment_rules()
    client = HttpClient(min_interval=2.0)
    sm = client.get(f"{SITE}/sitemap-products.xml")
    if sm is None or sm.status_code != 200:
        print("sitemap unavailable", client.errors)
        return 1
    urls = re.findall(r"<loc>(https://giaxeoto\.vn/([a-z0-9-]+)/([a-z0-9-]+))</loc>", sm.text)
    slugs = {(b, s) for _, b, s in urls}
    todo = [(u, b, s) for u, b, s in urls if b in brands and not (re.search(r"-(19|20)\d\d$", s) and (b, re.sub(r"-(19|20)\d\d$", "", s)) in slugs)]
    todo += [(f"{SITE}/{path}", b, slug) for b, slug, path, _ in EXTRA_PAGES if b in brands]
    names = {(b, slug): nm for b, slug, _, nm in EXTRA_PAGES if nm}
    if only:
        todo = [t for t in todo if t[1] in only]
    if limit:
        todo = todo[:limit]
    print(f"{len(todo)} model pages to fetch", flush=True)

    model_dir = ROOT / "data" / "models"
    catalog_path = model_dir / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    catalog_ids = {m["id"] for m in catalog}
    file_ids = {json.loads(p.read_text(encoding="utf-8"))["id"] for p in model_dir.glob("*/*.json")}
    segments_path = ROOT / "data" / "segments.json"
    segments = json.loads(segments_path.read_text(encoding="utf-8"))
    seg_ids = {s["id"] for s in segments}
    written: list[str] = []
    skipped: list[str] = []
    replaced: set[str] = set()
    for url, brand, slug in todo:
        if f"{brand}/{slug}" in SKIP_PAGES:
            continue
        model_id = slug if slug.startswith(brand) else f"{brand}-{slug}"
        if model_id in file_ids:
            skipped.append(f"{model_id}: already has a hand-maintained file")
            continue
        r = client.get(url)
        if r is None or r.status_code != 200:
            skipped.append(f"{model_id}: HTTP {getattr(r, 'status_code', 'error')}")
            continue
        h1, prices, cols = parse_page(r.text)
        if not prices:
            skipped.append(f"{model_id}: no price table")
            continue
        name = model_name(h1, slug.replace("-", " ").title())
        brand_name = next((b["name"] for b in json.loads((ROOT / "data" / "brands.json").read_text(encoding="utf-8")) if b["id"] == brand), brand)
        name = names.get((brand, slug), name)
        if brand_name.lower() not in name.lower() and brand not in name.lower():
            name = f"{brand_name} {name}"
        year_m = re.search(r"\b(20[12]\d)\b", h1)
        year = int(year_m.group(1)) if year_m else 2026
        kind_row = next((v for col in cols.values() for (lab, v) in col if lab.lower().startswith("kiểu xe")), "")
        body = body_from(kind_row) or body_from(h1) or body_from(" ".join(p for p, _ in prices)) or body_by_frequency(r.text)
        body = BODY_OVERRIDE.get(model_id, body)
        variants = []
        length = None
        origin = None
        for vname, price in prices:
            model_rest = re.sub(rf"^{re.escape(brand_name)}\s+", "", name, flags=re.I)
            short = vname
            for prefix in (name, model_rest):  # "BMW X5 X5 xDrive40i" -> "xDrive40i"
                trimmed = re.sub(rf"^{re.escape(prefix)}\s+", "", short, flags=re.I).strip()
                if trimmed and trimmed != short:
                    short = trimmed
                    break
            short = re.sub(r"\s+(?:19|20)\d\d$", "", short).strip() or short
            if short.lower() in {name.lower(), model_rest.lower()}:
                short = "Tiêu chuẩn"
            col = column_for(vname, cols) if cols else None
            specs = spec_for(col or [], vname)
            sources = [{"field_group": "price", "url": url, "crawled_at": TODAY, "method": "html"}]
            if col:
                sources.append({"field_group": "specs", "url": url, "crawled_at": TODAY, "method": "html"})
                for lab, v in col:
                    if lab.lower().startswith("nguồn gốc") and origin is None:
                        origin = "CBU" if "nhập" in v.lower() else "CKD" if re.search(r"lắp|trong nước|sản xuất", v.lower()) else None
            length = length or specs["dimensions"]["length_mm"]
            variants.append({
                "id": f"{model_id}-{slugify(short)}-{year}", "name": short, "year": year, "price_listed_vnd": price,
                "price_updated_at": TODAY, "price_source_url": url, "promotion_note": None, "needs_review": True,
                "specs": specs, "sources": sources,
            })
        # de-duplicate variant ids
        seen: dict[str, int] = {}
        for v in variants:
            n = seen.get(v["id"], 0)
            seen[v["id"]] = n + 1
            if n:
                v["id"] = f"{v['id']}-{n + 1}"
        if not body:
            skipped.append(f"{model_id}: body type unknown")
            continue
        seg = infer_segment(body, length, rules) or segment_by_price(body, min(p for _, p in prices))
        if not seg:
            skipped.append(f"{model_id}: no segment (body={body}, length={length})")
            continue
        if seg["id"] not in seg_ids:
            segments.append({"id": seg["id"], "label": seg["segment_label"], "segment": seg["segment"], "body_type": body})
            seg_ids.add(seg["id"])
        model = {
            "id": model_id, "brand_id": brand, "name": name, "body_type": body, "segment": seg["segment"],
            "segment_label": seg["segment_label"], "segment_inferred": True, "origin": origin, "origin_country": None,
            "powertrain_types": POWERTRAIN_OVERRIDE.get(model_id) or powertrain(f"{h1} {' '.join(p for p, _ in prices)}", brand), "status": "on_sale",
            "needs_review": True,
            "model_years": [{"year": year, "generation": None, "facelift": False, "launch_date_vn": None, "variants": variants, "images": []}],
        }
        if model_id in catalog_ids:
            old = next(m for m in catalog if m["id"] == model_id)
            model["origin_country"] = old.get("origin_country")
            model["origin"] = model["origin"] or old.get("origin")
            replaced.add(model_id)
        if not dry:
            path = model_dir / brand / f"{slug}.json"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(model, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        written.append(model_id)
        print(f"ok {model_id}: {len(variants)} variants, body={body}, seg={seg['id']}", flush=True)
    if not dry:
        catalog_path.write_text(json.dumps([m for m in catalog if m["id"] not in replaced], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        segments_path.write_text(json.dumps(sorted(segments, key=lambda s: s["id"]), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nwritten {len(written)}; skipped {len(skipped)}")
    for s in skipped:
        print(" -", s)
    return 0


if __name__ == "__main__":
    lim = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    only = set(sys.argv[sys.argv.index("--brand") + 1].split(",")) if "--brand" in sys.argv else None
    sys.exit(main(lim, "--dry-run" in sys.argv, only))
