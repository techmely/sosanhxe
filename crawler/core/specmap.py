"""Turn (label, raw value) pairs into a canonical Specs dict using config/field_aliases.yaml."""
from __future__ import annotations

import copy

from .aliases import resolve
from .normalizer import parse_dimensions, parse_number, parse_vnd
from .units import detect_power_unit, to_hp

INT_PATHS = {
    "dimensions.length_mm", "dimensions.width_mm", "dimensions.height_mm", "dimensions.wheelbase_mm",
    "dimensions.ground_clearance_mm", "dimensions.curb_weight_kg", "dimensions.gross_weight_kg",
    "dimensions.seats", "dimensions.trunk_l", "engine.displacement_cc", "engine.cylinders",
    "electric.range_km", "safety.airbags", "warranty.years",
}
FLOAT_PATHS = {
    "dimensions.turning_radius_m", "dimensions.fuel_tank_l", "engine.torque_nm", "electric.motor_power_kw",
    "electric.battery_kwh", "electric.dc_fast_kw", "electric.ac_kw", "wheels.rim_inch", "comfort.screen_inch",
    "fuel_consumption_l100km.combined", "fuel_consumption_l100km.urban", "fuel_consumption_l100km.extra_urban",
}
TRANSMISSIONS = ["eCVT", "CVT", "DCT", "AT", "MT"]


def _set(d: dict, path: str, value) -> None:
    parts = path.split(".")
    for p in parts[:-1]:
        d = d.setdefault(p, {})
    d[parts[-1]] = value


def _transmission(raw: str) -> tuple[str | None, int | None]:
    low = raw.lower()
    kind = None
    if "ecvt" in low:
        kind = "eCVT"
    elif "cvt" in low or "vô cấp" in low:
        kind = "CVT"
    elif "dct" in low or "ly hợp kép" in low:
        kind = "DCT"
    elif "tự động" in low or "at" in low.split() or "6at" in low or "automatic" in low:
        kind = "AT"
    elif "sàn" in low or "số tay" in low or "manual" in low or "mt" in low.split():
        kind = "MT"
    elif "1 cấp" in low or "một cấp" in low or "single" in low:
        kind = "single_speed"
    gears = parse_number(raw.split("cấp")[0]) if "cấp" in low and kind in ("AT", "MT", "DCT") else None
    return kind, int(gears) if gears else None


def _drivetrain(raw: str) -> str | None:
    low = raw.upper().replace(" ", "")
    for key, val in (("AWD", "AWD"), ("4WD", "4WD"), ("4X4", "4WD"), ("RWD", "RWD"), ("FWD", "FWD")):
        if key in low:
            return val
    if "cầutrước" in raw.lower().replace(" ", "") or "trướC".lower() in raw.lower():
        return "FWD"
    return None


def empty_specs() -> dict:
    from .schema import Specs
    return Specs().model_dump()


def build_specs(pairs: list[tuple[str, str]]) -> tuple[dict, int | None, list[str]]:
    specs = copy.deepcopy(empty_specs())
    price: int | None = None
    unknown: list[str] = []
    for label, raw in pairs:
        raw = (raw or "").strip()
        field = resolve(label)
        if field is None:
            unknown.append(label)
            continue
        if not raw or raw in {"-", "–"}:
            continue
        if field == "price_listed_vnd":
            price = parse_vnd(raw) or price
        elif field == "engine.power_hp":
            hp, orig, unit = to_hp(parse_number(raw), detect_power_unit(raw))
            _set(specs, "engine.power_hp", hp)
            _set(specs, "engine.power_hp_original", orig)
            _set(specs, "engine.power_unit_original", unit)
        elif field == "dimensions.length_mm" and "x" in raw.lower() and raw.count("x") + raw.count("×") >= 2:
            length, w, h = parse_dimensions(raw.replace("×", "x"))
            _set(specs, "dimensions.length_mm", length)
            _set(specs, "dimensions.width_mm", w)
            _set(specs, "dimensions.height_mm", h)
        elif field == "transmission.type":
            kind, gears = _transmission(raw)
            _set(specs, "transmission.type", kind)
            _set(specs, "transmission.gears", gears)
        elif field == "drivetrain":
            _set(specs, "drivetrain", _drivetrain(raw))
        elif field in INT_PATHS:
            v = parse_number(raw)
            _set(specs, field, int(round(v)) if v is not None else None)
        elif field in FLOAT_PATHS:
            _set(specs, field, parse_number(raw))
        else:
            _set(specs, field, raw)
    return specs, price, unknown
