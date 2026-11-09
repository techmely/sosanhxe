from __future__ import annotations

import json
from pathlib import Path

from crawler.core.schema import Variant


def validate_model_file(path: Path) -> None:
    content = json.loads(path.read_text(encoding="utf-8"))
    for model_year in content.get("model_years", []):
        for variant in model_year.get("variants", []):
            Variant.model_validate(variant)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    for file_path in (root / "data" / "models").glob("*/*.json"):
        validate_model_file(file_path)
    print("Data validation passed")
