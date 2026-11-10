"""Build public/search-index.json: a compact list of filterable fields, one row per variant."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_models() -> list[dict]:
    models = []
    for p in sorted((ROOT / "data" / "models").glob("*/*.json")):
        models.append(json.loads(p.read_text(encoding="utf-8")))
    cat = ROOT / "data" / "models" / "catalog.json"
    if cat.exists():
        models += json.loads(cat.read_text(encoding="utf-8"))
    return models


def rows() -> list[dict]:
    out = []
    for m in load_models():
        for y in m["model_years"]:
            for v in y["variants"]:
                s = v.get("specs", {})
                dim, eng, saf = s.get("dimensions", {}), s.get("engine", {}), s.get("safety", {})
                out.append({
                    "id": v["id"], "model_id": m["id"], "model": m["name"], "variant": v["name"], "year": y["year"],
                    "brand": m["brand_id"], "body": m["body_type"], "segment": m["segment"], "segment_label": m["segment_label"],
                    "price": v.get("price_listed_vnd"), "origin": m.get("origin"), "powertrain": m["powertrain_types"],
                    "seats": dim.get("seats"), "gearbox": (s.get("transmission") or {}).get("type"), "drive": s.get("drivetrain"),
                    "hp": eng.get("power_hp"), "clearance": dim.get("ground_clearance_mm"), "airbags": saf.get("airbags"),
                    "adas": len(saf["adas"]) if saf.get("adas") is not None else None,
                    "ncap": (saf.get("ncap") or {}).get("stars"),
                })
    return out


if __name__ == "__main__":
    data = rows()
    target = ROOT / "public" / "search-index.json"
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(data)} rows to {target}")
