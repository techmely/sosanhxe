"""Detect large changes so the workflow opens a PR instead of committing straight to main."""
from __future__ import annotations

from dataclasses import dataclass, field

PRICE_CHANGE_LIMIT = 0.15
FIELD_LOSS_LIMIT = 0.30


def count_fields(obj) -> int:
    if isinstance(obj, dict):
        return sum(count_fields(v) for v in obj.values())
    if isinstance(obj, list):
        return sum(count_fields(v) for v in obj)
    return 0 if obj is None else 1


@dataclass
class DiffResult:
    needs_pr: bool = False
    reasons: list[str] = field(default_factory=list)


def _variants(model: dict) -> dict[str, dict]:
    return {v["id"]: v for y in model.get("model_years", []) for v in y.get("variants", [])}


def diff_models(old: dict | None, new: dict) -> DiffResult:
    res = DiffResult()
    if not old:
        return res
    ov, nv = _variants(old), _variants(new)
    for vid, v in nv.items():
        before = ov.get(vid)
        if not before:
            continue
        p0, p1 = before.get("price_listed_vnd"), v.get("price_listed_vnd")
        if p0 and p1 and abs(p1 - p0) / p0 > PRICE_CHANGE_LIMIT:
            res.reasons.append(f"{vid}: giá đổi {p0:,} -> {p1:,} (>{int(PRICE_CHANGE_LIMIT*100)}%)")
        f0, f1 = count_fields(before.get("specs")), count_fields(v.get("specs"))
        if f0 and (f0 - f1) / f0 > FIELD_LOSS_LIMIT:
            res.reasons.append(f"{vid}: mất {f0 - f1}/{f0} trường thông số (>{int(FIELD_LOSS_LIMIT*100)}%)")
    for vid in ov.keys() - nv.keys():
        res.reasons.append(f"{vid}: biến mất khỏi dữ liệu mới")
    res.needs_pr = bool(res.reasons)
    return res
