"""Images mode: download, process and attach images (IMAGE_MODE=local|hotlink)."""
from __future__ import annotations

import os
from pathlib import Path

from .core.http import HttpClient
from .core.images import pick_images, process_image
from .core.writer import write_json
from .pipeline import BrandResult, load_models, match_model


def crawl_images(root: Path, brand_cfg: dict, adapter, http: HttpClient) -> BrandResult:
    mode = os.environ.get("IMAGE_MODE", "local")
    res = BrandResult(brand_cfg["id"])
    known = load_models(root, brand_cfg["id"])
    for stub in adapter.list_models():
        model = match_model(known, brand_cfg["id"], stub)
        if model is None:
            continue
        records = pick_images(adapter.fetch_images(stub))
        if not records or not model["model_years"]:
            continue
        year_entry = max(model["model_years"], key=lambda y: y["year"])
        slug = model["id"].removeprefix(brand_cfg["id"] + "-")
        images = []
        for rec in records:
            resp = http.get(rec.url_original)
            if resp is None:
                continue
            try:
                info = process_image(resp.content, root / "public", brand_cfg["id"], slug, year_entry["year"])
            except Exception as exc:  # noqa: BLE001 - corrupt/unsupported image
                res.errors.append(f"{rec.url_original}: {exc!r}")
                continue
            images.append({
                "url_local": info["url_local"] if mode == "local" else info["thumb_local"],
                "url_original": rec.url_original, "source_page": rec.source_page, "credit": rec.credit,
                "width": info["width"], "height": info["height"], "type": rec.type,
                "color_name": rec.color_name, "year": year_entry["year"],
            })
        if images:
            year_entry["images"] = images
            write_json(root / "data" / "models" / brand_cfg["id"] / f"{slug}.json", model)
            res.models += 1
    res.errors += http.errors
    return res
