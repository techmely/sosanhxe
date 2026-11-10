"""Apply data/overrides/{brand}/{model}.yaml last; override values always win."""
from __future__ import annotations

from pathlib import Path

import yaml


def _merge(dst: dict, src: dict) -> dict:
    for k, v in src.items():
        if isinstance(v, dict) and isinstance(dst.get(k), dict):
            _merge(dst[k], v)
        else:
            dst[k] = v
    return dst


def apply_overrides(model: dict, root: Path) -> dict:
    path = root / "data" / "overrides" / model["brand_id"] / f"{model['id'].removeprefix(model['brand_id'] + '-')}.yaml"
    if not path.exists():
        path = root / "data" / "overrides" / model["brand_id"] / f"{model['id']}.yaml"
    if not path.exists():
        return model
    ov = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    for vo in ov.get("variants", []) or []:
        for year in model.get("model_years", []):
            for variant in year.get("variants", []):
                if variant["id"] == vo.get("id"):
                    _merge(variant, {k: v for k, v in vo.items() if k != "id"})
    top = {k: v for k, v in ov.items() if k != "variants"}
    return _merge(model, top)
