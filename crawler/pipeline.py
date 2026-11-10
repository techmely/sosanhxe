"""Merge adapter output into data/ without ever inventing values.

Rules:
- Only models already described in data/ (identity, body type, segment are human-curated) are updated;
  unknown crawled models are reported as `unmapped` for a human to add.
- Absent values stay null. Out-of-range values set `needs_review` on the variant.
- Overrides are applied last and always win.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass, field
from pathlib import Path

from .core.diff import diff_models
from .core.interfaces import ModelStub
from .core.normalizer import slugify
from .core.overrides import apply_overrides
from .core.ranges import out_of_range
from .core.schema import Model, Specs
from .core.writer import read_json, write_json


@dataclass
class BrandResult:
    brand: str
    status: str = "ok"
    models: int = 0
    with_price: int = 0
    errors: list[str] = field(default_factory=list)
    unmapped: list[str] = field(default_factory=list)
    missing: list[str] = field(default_factory=list)
    review: list[str] = field(default_factory=list)
    diff: list[str] = field(default_factory=list)
    needs_pr: bool = False

    def as_dict(self) -> dict:
        return self.__dict__.copy()


def load_models(root: Path, brand_id: str) -> dict[str, dict]:
    """All known models of a brand keyed by id (standalone files override catalog entries)."""
    models: dict[str, dict] = {}
    for m in read_json(root / "data" / "models" / "catalog.json", []):
        if m["brand_id"] == brand_id:
            models[m["id"]] = m
    for p in sorted((root / "data" / "models" / brand_id).glob("*.json")):
        m = read_json(p)
        models[m["id"]] = m
    return models


def match_model(models: dict[str, dict], brand_id: str, stub: ModelStub) -> dict | None:
    def norm(s: str) -> str:
        return slugify(s).removeprefix(brand_id + "-")
    keys = {norm(stub.id), norm(stub.name)}
    for m in models.values():
        if norm(m["id"]) in keys or norm(m["name"]) in keys:
            return m
    return None


def _flat(variant: dict) -> dict:
    flat = dict(variant.get("specs", {}))
    flat["price_listed_vnd"] = variant.get("price_listed_vnd")
    return flat


def merge_variant(model: dict, record_specs, year: int, source_url: str, crawled_at: str, price: int | None, promo: str | None = None) -> dict:
    year_entry = next((y for y in model["model_years"] if y["year"] == year), None)
    if year_entry is None:
        year_entry = {"year": year, "generation": None, "facelift": False, "launch_date_vn": None, "variants": [], "images": []}
        model["model_years"].append(year_entry)
    variant = next((v for v in year_entry["variants"] if v["id"] == record_specs["id"]), None)
    if variant is None:
        variant = {"id": record_specs["id"], "name": record_specs["name"], "year": year, "price_listed_vnd": None,
                   "price_updated_at": None, "price_source_url": None, "promotion_note": None,
                   "needs_review": False, "specs": Specs().model_dump(), "sources": []}
        year_entry["variants"].append(variant)
    if record_specs.get("specs"):
        for group, value in record_specs["specs"].items():
            if isinstance(value, dict):
                for k, v in value.items():
                    if v is not None:
                        variant["specs"].setdefault(group, {})[k] = v
            elif value is not None:
                variant["specs"][group] = value
        variant["sources"] = [s for s in variant["sources"] if s["field_group"] != "specs"] + [
            {"field_group": "specs", "url": source_url, "crawled_at": crawled_at, "method": record_specs.get("method", "html")}]
    if price is not None:
        variant["price_listed_vnd"] = price
        variant["price_updated_at"] = crawled_at
        variant["price_source_url"] = source_url
        variant["promotion_note"] = promo
        variant["sources"] = [s for s in variant["sources"] if s["field_group"] != "price"] + [
            {"field_group": "price", "url": source_url, "crawled_at": crawled_at, "method": record_specs.get("method", "html")}]
    variant["needs_review"] = bool(out_of_range(_flat(variant)))
    return variant


def crawl_brand(root: Path, brand_cfg: dict, adapter, *, year: int, write: bool = True) -> BrandResult:
    res = BrandResult(brand=brand_cfg["id"])
    known = load_models(root, brand_cfg["id"])
    try:
        stubs = adapter.list_models()
    except Exception as exc:  # noqa: BLE001 - one brand must never stop the others
        res.status, res.errors = "error", [f"list_models: {exc!r}"]
        return res
    if not stubs:
        res.status = "no_models"
    updated: dict[str, dict] = {}
    for stub in stubs:
        model = match_model(known, brand_cfg["id"], stub)
        if model is None:
            res.unmapped.append(f"{stub.name} ({stub.url})")
            continue
        try:
            old = copy.deepcopy(model)
            new = updated.get(model["id"]) or copy.deepcopy(model)
            for rec in adapter.fetch_specs(stub):
                merge_variant(new, {"id": rec.variant_id, "name": rec.variant_name, "specs": rec.specs}, rec.year or year,
                              rec.source_url, rec.crawled_at, rec.price_listed_vnd)
            for pr in adapter.fetch_model_prices(stub):
                merge_variant(new, {"id": pr.variant_id, "name": pr.variant_name, "specs": {}}, pr.year or year,
                              pr.source_url, pr.crawled_at, pr.price_listed_vnd, pr.promotion_note)
            new = apply_overrides(new, root)
            Model.model_validate(new)
            d = diff_models(old, new)
            res.diff += d.reasons
            res.needs_pr = res.needs_pr or d.needs_pr
            updated[model["id"]] = new
        except Exception as exc:  # noqa: BLE001
            res.errors.append(f"{stub.name}: {exc!r}")
    for model in known.values():
        res.models += 1
        variants = [v for y in (updated.get(model["id"]) or model)["model_years"] for v in y["variants"]]
        if any(v["price_listed_vnd"] for v in variants):
            res.with_price += 1
        else:
            res.missing.append(f"{model['name']}: chưa có giá")
        res.review += [f"{v['id']}" for v in variants if v.get("needs_review")]
    http_errors = getattr(getattr(adapter, "http", None), "errors", [])
    res.errors += http_errors
    if res.errors and not updated:
        res.status = "error" if res.status == "ok" else res.status
    if write and updated:
        catalog_path = root / "data" / "models" / "catalog.json"
        catalog = read_json(catalog_path, [])
        moved = {m["id"] for m in catalog} & updated.keys()
        for mid, model in updated.items():
            write_json(root / "data" / "models" / brand_cfg["id"] / f"{mid.removeprefix(brand_cfg['id'] + '-')}.json", model)
        if moved:
            write_json(catalog_path, [m for m in catalog if m["id"] not in moved])
    return res
