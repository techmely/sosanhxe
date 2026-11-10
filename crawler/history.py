"""History mode: rebuild price history from Wayback Machine snapshots (about one per month, 3 years)."""
from __future__ import annotations

from datetime import date
from pathlib import Path

from .core.http import HttpClient
from .core.wayback import list_snapshots
from .core.writer import read_json, write_json
from .pipeline import BrandResult, load_models, match_model

YEARS_BACK = 3


def crawl_history(root: Path, brand_cfg: dict, adapter, http: HttpClient) -> BrandResult:
    res = BrandResult(brand_cfg["id"])
    known = load_models(root, brand_cfg["id"])
    today = date.today()
    for stub in adapter.list_models():
        model = match_model(known, brand_cfg["id"], stub)
        if model is None or not stub.url:
            continue
        path = root / "data" / "prices" / brand_cfg["id"] / "history" / f"{model['id']}.json"
        path = root / "data" / "prices" / "history" / brand_cfg["id"] / f"{model['id']}.json"
        history = read_json(path, {"model_id": model["id"], "points": []})
        have = {(p["variant_id"], p["date"]) for p in history["points"]}
        for snap in list_snapshots(http, stub.url, today.year - YEARS_BACK, today.year):
            resp = http.get(snap.raw_url)
            if resp is None:
                continue
            for rec in adapter.parse_prices(resp.text, stub.url, stub):
                if rec.price_listed_vnd is None or (rec.variant_id, snap.date) in have:
                    continue
                history["points"].append({"variant_id": rec.variant_id, "date": snap.date,
                                          "price_listed_vnd": rec.price_listed_vnd, "source_url": snap.raw_url})
                have.add((rec.variant_id, snap.date))
        if history["points"]:
            history["points"].sort(key=lambda p: (p["variant_id"], p["date"]))
            write_json(path, history)
            res.models += 1
    res.errors += http.errors
    return res
