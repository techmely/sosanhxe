"""Import the pickup price list (+ spec tables where published) from giaxeoto.vn.

Third-party aggregator, so every record keeps its page URL as source (method "html").
Only facts that appear in structured lines/tables are taken; anything else stays null.
Usage: python -m scripts.import_giaxeoto [--dry-run]
"""
from __future__ import annotations

import html as htmllib
import json
import re
import sys
import unicodedata
from datetime import date
from pathlib import Path

from selectolax.lexbor import LexborHTMLParser

from crawler.core.http import HttpClient
from crawler.core.normalizer import slugify
from crawler.core.specmap import build_specs

ROOT = Path(__file__).resolve().parents[1]
LIST_URL = "https://giaxeoto.vn/gia-xe-ban-tai-pickup-201"
TODAY = date.today().isoformat()

# listing heading -> (model id, brand id, model name, detail page, origin facts stated on the page)
MODELS = {
    "XE BÁN TẢI MAZDA BT50": ("mazda-bt-50", "mazda", "Mazda BT-50", "https://giaxeoto.vn/mazda/bt-50", None),
    "XE BÁN TẢI FORD RANGER": ("ford-ranger", "ford", "Ford Ranger", "https://giaxeoto.vn/ford/ranger", None),
    "XE BÁN TẢI NISSAN NAVARA": ("nissan-navara", "nissan", "Nissan Navara", "https://giaxeoto.vn/nissan/navara", ("CBU", "Thái Lan")),
    "MITSUBISHI TRITON": ("mitsubishi-triton", "mitsubishi", "Mitsubishi Triton", "https://giaxeoto.vn/mitsubishi/triton", ("CBU", "Thái Lan")),
    "TOYOTA HILUX PICKUP": ("toyota-hilux", "toyota", "Toyota Hilux", "https://giaxeoto.vn/toyota/hilux", None),
    "ISUZU D-MAX": ("isuzu-d-max", "isuzu", "Isuzu D-Max", "https://giaxeoto.vn/isuzu/d-max", None),
}
PRICE_RE = re.compile(r"^(?P<name>.*?):\s*(?P<num>[\d.,]+)\s*(?P<unit>tỷ|triệu)?\s*VN[ĐD]\s*$", re.I)


PREFIX = re.compile(r"^(?:ford|mazda|nissan|mitsubishi|toyota|isuzu)?\s*(?:ranger|bt-?\s?50|navara|triton|hilux|d-?max)\s+", re.I)


def vnd(num: str, unit: str | None) -> int | None:
    if (unit or "").lower() == "tỷ":
        return int(round(float(num.replace(",", ".")) * 1_000_000_000))
    if (unit or "").lower() == "triệu":
        return int(round(float(num.replace(",", ".")) * 1_000_000))
    digits = re.sub(r"\D", "", num)
    return int(digits) if digits else None


def text_lines(page: str) -> list[str]:
    page = re.sub(r"<(script|style).*?</\1>", "", page, flags=re.S)
    page = re.sub(r"</?(p|div|li|h[1-6]|br|tr|ul|section)[^>]*>", "\n", page)
    page = re.sub(r"<[^>]+>", " ", page)
    return [unicodedata.normalize("NFC", re.sub(r"\s+", " ", htmllib.unescape(line))).strip() for line in page.split("\n") if line.strip()]


def parse_listing(page: str) -> dict[str, list[tuple[str, int]]]:
    out: dict[str, list[tuple[str, int]]] = {}
    current: str | None = None
    lines = text_lines(page)
    i = 0
    while i < len(lines):
        line = lines[i]
        if line in MODELS:
            current = line
        elif line.isupper() and line not in MODELS and len(line) > 8:
            current = None  # other (unsupported) brand section: Jeep, Ram, UAZ...
        elif current:
            m = PRICE_RE.match(line)
            if not m and i + 1 < len(lines):  # label split across lines
                m = PRICE_RE.match(f"{line} {lines[i + 1]}")
                if m:
                    i += 1
            if m and re.search(r"[A-Za-z]", m["name"]):
                name = PREFIX.sub("", re.sub(r"^.*?\bGiá(?: xe)?(?: bán tải)?\s+", "", m["name"]).strip()).strip()
                price = vnd(m["num"], m["unit"])
                if price and price >= 100_000_000:
                    out.setdefault(current, []).append((name, price))
        i += 1
    return out


def parse_spec_table(page: str) -> dict[str, list[tuple[str, str]]]:
    """Return {column header: [(label, value)]} for a 'Thông số kỹ thuật' table, if present."""
    tree = LexborHTMLParser(page)
    for table in tree.css("table"):
        rows = [[c.text(separator=" ").strip() for c in r.css("th, td")] for r in table.css("tr")]
        if rows and rows[0] and rows[0][0].lower().startswith("thông số"):
            cols = rows[0][1:]
            return {col: [(r[0], r[i + 1]) for r in rows[1:] if len(r) > i + 1] for i, col in enumerate(cols)}
    return {}


def spec_for(pairs: list[tuple[str, str]], variant: str) -> dict:
    """Specs from one table column. Drivetrain/transmission come from the variant name because a
    column can cover several trims (e.g. "4x2/4x4")."""
    cleaned = []
    extra: dict[str, object] = {}
    for label, raw in pairs:
        low = label.lower()
        raw = re.sub(r"\s*x\s*", "x", raw) if low.startswith("kích thước") else raw
        if low.startswith("mâm xe"):  # this site labels the tyre size "Mâm xe"
            extra["tire"] = raw
        elif "bán kính" in low and "(mm)" in low:
            n = re.sub(r"\D", "", raw)
            if n:
                extra["turning"] = int(n) / 1000
        elif low.startswith("bình nhiên liệu"):
            n = re.sub(r"\D", "", raw)
            if n:
                extra["tank"] = float(n)
        elif low.startswith("công suất cực đại"):
            hp, _, rpm = raw.partition("/")
            unit = "PS" if "ps" in low else "HP"
            cleaned.append(("Công suất cực đại", f"{hp.strip()} {unit}"))
            if rpm.strip().isdigit():
                extra["power_rpm"] = int(rpm.strip())
        elif low.startswith(("dung tích động cơ", "dẫn động", "hộp số")):
            continue  # displacement is rounded ("2.0L"); drivetrain/gearbox are taken from the variant name
        else:
            cleaned.append((label, raw))
    specs, _, _ = build_specs(cleaned)
    if "tire" in extra:
        specs["wheels"]["tire_size"] = extra["tire"]
    if "turning" in extra:
        specs["dimensions"]["turning_radius_m"] = extra["turning"]
    if "tank" in extra:
        specs["dimensions"]["fuel_tank_l"] = extra["tank"]
    if "power_rpm" in extra:
        specs["engine"]["power_rpm"] = extra["power_rpm"]
    gearbox = next((raw for label, raw in pairs if label.lower().startswith("hộp số")), "")
    kind = "AT" if re.search(r"(?<![A-Za-z])AT(?![A-Za-z])", variant) else "MT" if re.search(r"(?<![A-Za-z])MT(?![A-Za-z])", variant) else None
    if kind:
        specs["transmission"]["type"] = kind
        m = re.match(r"(\d+)\s*(AT|MT)", gearbox.strip())
        if m and m.group(2) == kind:
            specs["transmission"]["gears"] = int(m.group(1))
    if re.search(r"4x4", variant):
        specs["drivetrain"] = "4WD"
    return specs


def prune(d):
    if isinstance(d, dict):
        return {k: prune(v) for k, v in d.items()}
    return d


def find_column(variant: str, cols: dict[str, list]) -> list | None:
    """Match a variant to a spec column by its trim name (XLS / Sport / Wildtrak ...), never ambiguously."""
    words = set(re.findall(r"[a-z0-9]+", variant.lower()))
    hits = [c for c in cols if (t := c.lower().split()[-1]) in words and t not in {"ranger"}]
    if len(hits) != 1:
        return None
    if re.search(r"(?<![A-Za-z])MT(?![A-Za-z])", variant) and "xls" in hits[0].lower():
        return None  # the table's XLS column is the automatic version
    return cols[hits[0]]


def load_existing(model_id: str, brand: str, slug: str):
    path = ROOT / "data" / "models" / brand / f"{slug}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8")), path
    catalog = ROOT / "data" / "models" / "catalog.json"
    for m in json.loads(catalog.read_text(encoding="utf-8")):
        if m["id"] == model_id:
            return m, path
    return None, path


def main(dry: bool) -> int:
    client = HttpClient(min_interval=2.0)
    resp = client.get(LIST_URL)
    if resp is None or resp.status_code != 200:
        print("cannot fetch listing", client.errors)
        return 1
    listing = parse_listing(resp.text)
    catalog_path = ROOT / "data" / "models" / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    removed: set[str] = set()
    for heading, (model_id, brand, name, detail_url, origin) in MODELS.items():
        rows = listing.get(heading)
        if not rows:
            print(f"- {name}: no price lines found, skipped")
            continue
        slug = model_id.removeprefix(f"{brand}-")
        existing, path = load_existing(model_id, brand, slug)
        spec_cols: dict[str, list] = {}
        d = client.get(detail_url)
        if d is not None and d.status_code == 200:
            spec_cols = parse_spec_table(d.text)
        generation = None
        if existing and existing.get("model_years"):
            generation = existing["model_years"][0].get("generation")
        variants = []
        for vname, price in rows:
            vid = f"{model_id}-{slugify(vname)}-2026"
            specs = spec_for([], vname)  # only facts stated in the variant name (AT/MT, 4x4)
            sources = [{"field_group": "price", "url": LIST_URL, "crawled_at": TODAY, "method": "html"}]
            col = find_column(vname, spec_cols) if spec_cols else None
            if col:
                specs = spec_for(col, vname)
                sources.append({"field_group": "specs", "url": detail_url, "crawled_at": TODAY, "method": "html"})
            variants.append({
                "id": vid, "name": vname, "year": 2026, "price_listed_vnd": price, "price_updated_at": TODAY,
                "price_source_url": LIST_URL, "promotion_note": None, "needs_review": True, "specs": specs, "sources": sources,
            })
        model = existing or {
            "id": model_id, "brand_id": brand, "name": name, "body_type": "pickup", "segment": "D",
            "segment_label": "Bán tải hạng D", "origin": origin[0] if origin else None,
            "origin_country": origin[1] if origin else None, "powertrain_types": ["ice"], "status": "on_sale",
        }
        model["needs_review"] = True
        model["model_years"] = [{
            "year": 2026, "generation": generation, "facelift": False, "launch_date_vn": None,
            "variants": variants, "images": [],
        }]
        print(f"- {name}: {len(variants)} variants, specs for {sum(1 for v in variants if len(v['sources']) > 1)}")
        if dry:
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(model, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        removed.add(model_id)
    if not dry and removed:
        catalog = [m for m in catalog if m["id"] not in removed]
        catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main("--dry-run" in sys.argv))
