"""Parsing helpers for Vietnamese-formatted numbers and labels."""
from __future__ import annotations

import re
import unicodedata

_NUM = r"\d[\d.,]*"


def _to_float(raw: str) -> float | None:
    """Parse '1.150.000.000', '1,15', '2.0', '1,497' into a float (VN thousands '.' / decimal ',')."""
    s = raw.strip().replace(" ", "")
    if not s or not re.search(r"\d", s):
        return None
    if "," in s and "." in s:
        # whichever comes last is the decimal separator
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "." in s:
        parts = s.split(".")
        # '1.150.000' / '4.460' / '860.000' => thousands separators; '2.0' / '1.8' => decimal
        if len(parts) > 2 or (len(parts[-1]) == 3 and 1 <= len(parts[0]) <= 3 and parts[0] != "0"):
            s = s.replace(".", "")
    elif "," in s:
        parts = s.split(",")
        if len(parts) > 2:
            s = s.replace(",", "")
        else:
            s = s.replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def parse_number(text: str | None) -> float | None:
    if not text:
        return None
    m = re.search(_NUM, text)
    return _to_float(m.group(0)) if m else None


def parse_vnd(text: str | None) -> int | None:
    """'1.150.000.000 VNĐ' -> 1150000000, '1,15 tỷ' -> 1150000000, '860 triệu' -> 860000000."""
    if not text:
        return None
    low = unicodedata.normalize("NFC", text.lower())
    m = re.search(rf"({_NUM})\s*(tỷ|ty|tỉ|triệu|trieu|tr\b)", low)
    if m:
        value = _to_float(m.group(1))
        if value is None:
            return None
        mult = 1_000_000_000 if m.group(2) in ("tỷ", "ty", "tỉ") else 1_000_000
        return int(round(value * mult))
    m = re.search(_NUM, low)
    if not m:
        return None
    digits = re.sub(r"[.,\s]", "", m.group(0))
    if not digits.isdigit():
        return None
    value = int(digits)
    # A bare number below 1 million is not a car price (likely a mis-parse) -> reject.
    return value if value >= 1_000_000 else None


def parse_dimensions(text: str | None) -> tuple[int | None, int | None, int | None]:
    """'4.460 x 1.825 x 1.620' -> (4460, 1825, 1620)."""
    if not text:
        return (None, None, None)
    nums = re.findall(r"\d[\d.,]*", text)
    vals = [int(re.sub(r"[.,]", "", n)) for n in nums[:3]]
    vals += [None] * (3 - len(vals))
    return tuple(vals)  # type: ignore[return-value]


def parse_bool(text: str | None) -> bool | None:
    if text is None:
        return None
    low = text.strip().lower()
    if low in {"có", "co", "yes", "✓", "●", "true", "x"}:
        return True
    if low in {"không", "khong", "no", "-", "–", "✗", "false", ""}:
        return False
    return None


def clean_label(text: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", text)).strip().lower().rstrip(":")


def slugify(text: str) -> str:
    s = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")
