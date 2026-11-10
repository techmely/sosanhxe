"""Plausibility checks. Out-of-range values are flagged needs_review (never silently dropped)."""
from __future__ import annotations

RANGES: dict[str, tuple[float, float]] = {
    "engine.power_hp": (50, 800),
    "dimensions.length_mm": (3000, 6000),
    "dimensions.width_mm": (1400, 2200),
    "dimensions.height_mm": (1200, 2300),
    "dimensions.wheelbase_mm": (2000, 3500),
    "dimensions.ground_clearance_mm": (100, 350),
    "dimensions.seats": (2, 16),
    "engine.torque_nm": (60, 1500),
    "price_listed_vnd": (100_000_000, 20_000_000_000),
    "electric.battery_kwh": (5, 250),
}


def get_path(data: dict, path: str):
    cur = data
    for part in path.split("."):
        if not isinstance(cur, dict):
            return None
        cur = cur.get(part)
    return cur


def out_of_range(flat: dict) -> list[str]:
    bad = []
    for path, (lo, hi) in RANGES.items():
        v = get_path(flat, path)
        if isinstance(v, (int, float)) and not (lo <= v <= hi):
            bad.append(path)
    return bad
