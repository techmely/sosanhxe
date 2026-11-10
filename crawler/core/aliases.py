"""Map Vietnamese/English spec labels to canonical Specs paths using config/field_aliases.yaml."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import yaml

from .normalizer import clean_label

ROOT = Path(__file__).resolve().parents[2]


@lru_cache(maxsize=1)
def alias_map(path: str | None = None) -> dict[str, str]:
    raw = yaml.safe_load(Path(path or ROOT / "config" / "field_aliases.yaml").read_text(encoding="utf-8"))
    out: dict[str, str] = {}
    for field, labels in raw.items():
        for label in labels:
            out[clean_label(label)] = field
    return out


def resolve(label: str) -> str | None:
    """Exact (cleaned) match first, then longest alias contained in the label."""
    key = clean_label(label)
    amap = alias_map()
    if key in amap:
        return amap[key]
    best = None
    for alias, field in amap.items():
        if alias in key and (best is None or len(alias) > len(best[0])):
            best = (alias, field)
    return best[1] if best else None
