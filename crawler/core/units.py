"""Unit conversion. Power is stored in hp; original value and unit are preserved."""
from __future__ import annotations

PS_TO_HP = 0.98632
KW_TO_HP = 1.34102


def to_hp(value: float | None, unit: str | None) -> tuple[float | None, float | None, str | None]:
    """Return (power_hp, power_hp_original, unit_original)."""
    if value is None:
        return (None, None, None)
    u = (unit or "hp").lower()
    if u == "ps":
        return (round(value * PS_TO_HP, 1), value, "ps")
    if u == "kw":
        return (round(value * KW_TO_HP, 1), value, "kw")
    return (round(value, 1), value, "hp")


def detect_power_unit(text: str) -> str:
    low = text.lower()
    if "kw" in low:
        return "kw"
    if "ps" in low or "cv" in low:
        return "ps"
    return "hp"
