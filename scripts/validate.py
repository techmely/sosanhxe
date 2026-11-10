"""Validate every data file. Exits non-zero on any error."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

from crawler.core.schema import Brand, Model, PriceHistory, Recall, SalesMonth, SegmentDef

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def check(label: str, fn) -> None:
    try:
        fn()
    except Exception as exc:  # noqa: BLE001
        errors.append(f"{label}: {exc}")


def model_files() -> list[Path]:
    return sorted((ROOT / "data" / "models").glob("*/*.json"))


def validate_models(brand_ids: set[str], segment_ids: set[str]) -> None:
    seen: set[str] = set()
    models: list[Model] = []
    for path in model_files():
        check(str(path.relative_to(ROOT)), lambda p=path: models.append(Model.model_validate(load(p))))
    catalog = ROOT / "data" / "models" / "catalog.json"
    if catalog.exists():
        for i, item in enumerate(load(catalog)):
            check(f"catalog.json[{i}]", lambda it=item: models.append(Model.model_validate(it)))
    variant_ids: set[str] = set()
    for model in models:
        if model.id in seen:
            errors.append(f"duplicate model id {model.id}")
        seen.add(model.id)
        if model.brand_id not in brand_ids:
            errors.append(f"{model.id}: unknown brand {model.brand_id}")
        if f"{model.body_type}-hang-{model.segment.lower()}" not in segment_ids:
            errors.append(f"{model.id}: no segment definition for {model.body_type}/{model.segment}")
        for year in model.model_years:
            for variant in year.variants:
                if variant.id in variant_ids:
                    errors.append(f"duplicate variant id {variant.id}")
                variant_ids.add(variant.id)
                if variant.price_listed_vnd is not None and not (variant.price_source_url and variant.price_updated_at):
                    errors.append(f"{variant.id}: price without source url/date")
    validate_history(seen, variant_ids)
    validate_extras(seen)


def validate_history(model_ids: set[str], variant_ids: set[str]) -> None:
    for path in sorted((ROOT / "data" / "prices" / "history").glob("*/*.json")):
        def one(p=path):
            h = PriceHistory.model_validate(load(p))
            if h.model_id not in model_ids:
                raise ValueError(f"unknown model {h.model_id}")
            # Variant ids may refer to older trims that no longer exist, so only the model is checked.
        check(str(path.relative_to(ROOT)), one)


def validate_extras(model_ids: set[str]) -> None:
    for path in sorted((ROOT / "data" / "sales").glob("*.json")):
        def sales(p=path):
            m = SalesMonth.model_validate(load(p))
            for e in m.entries:
                if e.model_id not in model_ids:
                    raise ValueError(f"unknown model {e.model_id}")
        check(str(path.relative_to(ROOT)), sales)
    for path in sorted((ROOT / "data" / "recalls").glob("*.json")):
        def recalls(p=path):
            items = load(p)
            for it in items if isinstance(items, list) else [items]:
                r = Recall.model_validate(it)
                if r.model_id not in model_ids:
                    raise ValueError(f"unknown model {r.model_id}")
        check(str(path.relative_to(ROOT)), recalls)


def validate_fees() -> None:
    data = load(ROOT / "data" / "fees" / "vn-registration.json")
    for key in ("registration_tax", "plate_fee", "inspection_fee", "road_maintenance_12_months", "compulsory_liability_insurance"):
        if key not in data:
            raise ValueError(f"missing {key}")
    if "default" not in data["registration_tax"]["by_province"]:
        raise ValueError("registration_tax.by_province needs default")
    if "default" not in data["plate_fee"]["by_province"]:
        raise ValueError("plate_fee.by_province needs default")


def validate_config() -> list[dict]:
    brands = yaml.safe_load((ROOT / "config" / "brands.yaml").read_text(encoding="utf-8"))
    for b in brands:
        for key in ("id", "name", "country", "official_site", "adapter", "enabled"):
            if key not in b:
                errors.append(f"brands.yaml {b.get('id')}: missing {key}")
    for name in ("segments", "field_aliases"):
        yaml.safe_load((ROOT / "config" / f"{name}.yaml").read_text(encoding="utf-8"))
    sources = yaml.safe_load((ROOT / "config" / "sources.yaml").read_text(encoding="utf-8"))
    for s in sources:
        if "domain" not in s or "allowed" not in s:
            errors.append(f"sources.yaml {s}: needs domain and allowed")
    return brands


def main() -> int:
    brands_cfg = validate_config()
    brands_json = load(ROOT / "data" / "brands.json")
    for i, b in enumerate(brands_json):
        check(f"brands.json[{i}]", lambda it=b: Brand.model_validate(it))
    brand_ids = {b["id"] for b in brands_json}
    if brand_ids != {b["id"] for b in brands_cfg}:
        errors.append("brands.json and config/brands.yaml list different brands")
    segments = load(ROOT / "data" / "segments.json")
    for i, s in enumerate(segments):
        check(f"segments.json[{i}]", lambda it=s: SegmentDef.model_validate(it))
    validate_models(brand_ids, {s["id"] for s in segments})
    check("fees", validate_fees)
    for path in (ROOT / "data" / "overrides").glob("*/*.yaml"):
        check(str(path.relative_to(ROOT)), lambda p=path: yaml.safe_load(p.read_text(encoding="utf-8")))
    if errors:
        print("Data validation FAILED:")
        for e in errors:
            print(" -", e)
        return 1
    print("Data validation passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
