"""Export Pydantic models to data/schema/*.json (JSON Schema) for the Astro/Zod side."""
from __future__ import annotations

import json
from pathlib import Path

from crawler.core.schema import EXPORTED

OUT = Path(__file__).resolve().parents[1] / "data" / "schema"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, model in EXPORTED.items():
        (OUT / f"{name}.schema.json").write_text(
            json.dumps(model.model_json_schema(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    print(f"Exported {len(EXPORTED)} schemas to {OUT}")


if __name__ == "__main__":
    main()
