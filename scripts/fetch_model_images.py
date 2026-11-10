"""Find one freely licensed exterior photo per model on Wikimedia Commons.

Only CC0 / public domain / CC BY / CC BY-SA files are accepted; author, licence and the Commons page are
stored on the image record (credit + source_page) and shown in the gallery. The file title must contain the
model's name so a Vios page never gets a Yaris photo. Images go through crawler.core.images (WebP 1200/400, no EXIF).
Usage: python -m scripts.fetch_model_images [--limit N] [--force | --upgrade | --interior] [--only id,id]\n--interior appends an interior photo (photo year >= 2020) to models that have none.
--upgrade replaces an existing photo only when a free photo taken in 2022 or later (and newer than the current one) exists.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from html import unescape
from pathlib import Path

from crawler.core.images import process_image

ROOT = Path(__file__).resolve().parents[1]
MIN_NEW_YEAR = 2022
# Commons files are named after series + generation code, not the engine badge; the code avoids old generations.
SEARCH_ALIAS = {"bmw-320i": "BMW 3 Series G20", "bmw-330i": "BMW 3 Series G20", "bmw-520i": "BMW 5 Series G60", "bmw-530i": "BMW 5 Series G30", "bmw-735i": "BMW 7 Series G70"}
ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else set()
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "SoSanhXe/1.0 (https://github.com/techmely/sosanhxe; image attribution kept per file)"}
OK_LICENSE = re.compile(r"^(cc0|public domain|pd|cc[- ]by(?:[- ]sa)?[- ]?\d?(?:\.\d)?)", re.I)
BAD_TITLE = re.compile(r"\b(?:concept|prototype|render|miniature|model car|toy|autonomous|interior|dashboard|engine|logo|badge|emblem|wheel|steering|seat|cockpit|tail ?light|headlight|diagram|brochure|poster|screenshot|key|sales|chassis|nội thất|interieur|innenraum|ambulance|polizei|police|taxi|rückansicht|finanzpolizei)\b", re.I)


INTERIOR_OK = re.compile(r"\b(?:interior|interieur|innenraum|dashboard|cockpit|cabin|steering wheel|infotainment|center console)\b", re.I)
# interior searches must not be rejected for the words that mark an interior photo
BAD_INTERIOR = re.compile(BAD_TITLE.pattern.replace("interior|", "").replace("dashboard|", "").replace("steering|", "").replace("cockpit|", "").replace("seat|", "").replace("interieur|", "").replace("innenraum|", "").replace("nội thất|", ""), re.I)
MIN_INTERIOR_YEAR = 2020


def call(**params) -> dict:
    params["format"] = "json"
    req = urllib.request.Request(API + "?" + urllib.parse.urlencode(params), headers=UA)
    return json.load(urllib.request.urlopen(req, timeout=30))


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def tokens_ok(title: str, model_name: str, brand_name: str) -> bool:
    """Brand and every model word must be whole words of the file title (so "Seal" does not match "Seal U")."""
    rest = re.sub(rf"^{re.escape(brand_name)}\s*", "", model_name, flags=re.I)
    words = re.findall(r"[a-z0-9]+", re.sub(r"(\d)([a-z])", r"\1 \2", title.lower()))
    wanted = re.findall(r"[a-z0-9]+", rest.lower())
    joined = " ".join(words)
    if not re.search(rf"(?<![a-z0-9]){re.escape(' '.join(wanted))}(?![a-z0-9])", joined):
        return False
    after = joined.split(" ".join(wanted), 1)[1].split()
    extra_variant = {"u", "l", "plus", "pro", "max", "sport", "sedan", "hybrid", "ev", "phev", "gt"}
    return norm(brand_name.split()[0]) in "".join(words) and not (after and after[0] in extra_variant and after[0] not in wanted)


def photo_year(meta: dict, title: str) -> int | None:
    """Year the photo was taken (EXIF/upload date from Commons metadata), falling back to a year in the title."""
    for key in ("DateTimeOriginal", "DateTime"):
        m = re.search(r"\b(20[0-3]\d|19\d\d)\b", re.sub(r"<[^>]+>", "", meta.get(key, {}).get("value", "")))
        if m:
            return int(m.group(1))
    m = re.search(r"\b(20[0-3]\d)\b", title)
    return int(m.group(1)) if m else None


def find(model_name: str, brand_name: str, min_year: int = 0, interior: bool = False) -> dict | None:
    """Best free exterior photo; among valid candidates the most recent one wins (needs a known date >= min_year)."""
    seen: dict[str, dict] = {}
    queries = (f"{model_name} interior", f"{model_name} dashboard", f"{model_name} interior 2024", f"{model_name} cabin") if interior else (
        model_name, f"{model_name} 2025", f"{model_name} 2024", f"{model_name} 2023")
    for q in queries:
        r = call(action="query", generator="search", gsrsearch=f"{q} filetype:bitmap", gsrnamespace=6, gsrlimit=30,
                 prop="imageinfo", iiprop="url|size|mime|extmetadata", iiurlwidth=1200)
        for p in (r.get("query", {}).get("pages") or {}).values():
            seen.setdefault(p["title"], p)
        time.sleep(0.5)
    best = None
    for p in seen.values():
        info = (p.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        lic = meta.get("LicenseShortName", {}).get("value", "")
        title = p["title"].removeprefix("File:")
        if interior and not INTERIOR_OK.search(title):
            continue
        if (info.get("mime") not in {"image/jpeg", "image/png"} or not OK_LICENSE.match(lic) or (BAD_INTERIOR if interior else BAD_TITLE).search(title)
                or not tokens_ok(title, model_name, brand_name) or info.get("width", 0) < 1000 or info.get("width", 0) < info.get("height", 1)):
            continue
        year = photo_year(meta, title)
        if min_year and (year is None or year < min_year):
            continue
        key = (year or 0, info.get("width", 0))
        if best is None or key > best[0]:
            artist = re.sub(r"<[^>]+>", "", unescape(meta.get("Artist", {}).get("value", ""))).strip() or "Unknown author"
            best = (key, {"thumb": info["thumburl"], "page": info["descriptionurl"], "credit": f"{artist[:80]} / {lic}", "title": title, "year": year})
    return best[1] if best else None


def add_interior(limit: int | None) -> int:
    """Append one free interior photo (type "interior") to models that have none; exterior photos are untouched."""
    brands = {b["id"]: b["name"] for b in json.loads((ROOT / "data" / "brands.json").read_text(encoding="utf-8"))}
    done = missing = 0
    for path in sorted((ROOT / "data" / "models").glob("*/*.json")):
        if limit and done + missing >= limit:
            break
        model = json.loads(path.read_text(encoding="utf-8"))
        if ONLY and model["id"] not in ONLY:
            continue
        if not model.get("model_years") or any(i["type"] == "interior" for y in model["model_years"] for i in y["images"]):
            continue
        try:
            hit = find(SEARCH_ALIAS.get(model["id"], model["name"]), brands[model["brand_id"]], MIN_INTERIOR_YEAR, interior=True)
            if not hit:
                missing += 1
                print(f"- {model['id']}: no suitable free interior photo")
                continue
            data = urllib.request.urlopen(urllib.request.Request(hit["thumb"], headers=UA), timeout=60).read()
        except Exception as exc:  # noqa: BLE001
            missing += 1
            print(f"- {model['id']}: {exc}")
            time.sleep(2)
            continue
        entry = next((y for y in model["model_years"] if y["images"]), model["model_years"][0])
        out = process_image(data, ROOT / "public", model["brand_id"], model["id"], entry["year"])
        entry["images"].append({
            "url_local": out["url_local"], "url_original": hit["thumb"], "source_page": hit["page"], "credit": hit["credit"],
            "width": out["width"], "height": out["height"], "type": "interior", "color_name": None, "year": hit["year"],
        })
        path.write_text(json.dumps(model, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        done += 1
        print(f"ok {model['id']}: {hit['title']} ({hit['credit']})", flush=True)
        time.sleep(1)
    print(f"\ninterior images added: {done}; none: {missing}")
    return 0


def main(limit: int | None, force: bool, upgrade: bool = False) -> int:
    brands = {b["id"]: b["name"] for b in json.loads((ROOT / "data" / "brands.json").read_text(encoding="utf-8"))}
    paths = sorted((ROOT / "data" / "models").glob("*/*.json"))
    done = missing = 0
    for path in paths:
        if limit and done + missing >= limit:
            break
        model = json.loads(path.read_text(encoding="utf-8"))
        if ONLY and model["id"] not in ONLY:
            continue
        current = next((i for y in model["model_years"] for i in y["images"]), None)
        if current and not (force or upgrade):
            continue
        try:
            # upgrade: only replace when a photo taken in MIN_NEW_YEAR or later (and newer than the current one) exists
            floor = max(MIN_NEW_YEAR, (current.get("year") or 0) + 1) if current and upgrade else 0
            hit = find(SEARCH_ALIAS.get(model["id"], model["name"]), brands[model["brand_id"]], floor)
            if not hit:
                missing += 1
                print(f"- {model['id']}: no suitable free photo")
                continue
            data = urllib.request.urlopen(urllib.request.Request(hit["thumb"], headers=UA), timeout=60).read()
        except Exception as exc:  # noqa: BLE001
            missing += 1
            print(f"- {model['id']}: {exc}")
            time.sleep(2)
            continue
        year_entry = model["model_years"][0]
        out = process_image(data, ROOT / "public", model["brand_id"], model["id"], year_entry["year"])
        for y in model["model_years"]:
            y["images"] = []
        year_entry["images"] = [{
            "url_local": out["url_local"], "url_original": hit["thumb"], "source_page": hit["page"], "credit": hit["credit"],
            "width": out["width"], "height": out["height"], "type": "exterior", "color_name": None, "year": hit["year"],
        }]
        path.write_text(json.dumps(model, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        done += 1
        print(f"ok {model['id']}: {hit['title']} ({hit['credit']})", flush=True)
        time.sleep(1)
    print(f"\nimages added: {done}; no image: {missing}")
    return 0


if __name__ == "__main__":
    lim = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    if "--interior" in sys.argv:
        sys.exit(add_interior(lim))
    sys.exit(main(lim, "--force" in sys.argv, "--upgrade" in sys.argv))
