"""Report image size by brand and fail if public/img exceeds the budget (default 400 MB)."""
from __future__ import annotations

import os
import sys
from pathlib import Path

BUDGET_MB = float(os.environ.get("IMAGE_BUDGET_MB", "400"))
ROOT = Path(__file__).resolve().parents[1] / "public" / "img"


def size_mb(path: Path) -> float:
    return sum(f.stat().st_size for f in path.rglob("*") if f.is_file()) / 1024 / 1024 if path.exists() else 0.0


def main() -> int:
    total = size_mb(ROOT)
    for brand_dir in sorted(p for p in ROOT.glob("*") if p.is_dir()):
        print(f"  {brand_dir.name:<14} {size_mb(brand_dir):8.2f} MB")
    print(f"Image size: {total:.2f} MB (budget {BUDGET_MB:.0f} MB)")
    if total > BUDGET_MB:
        print("Image budget exceeded: switch to IMAGE_MODE=hotlink or prune images", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
