from __future__ import annotations

from pathlib import Path

MAX_IMAGE_BUDGET_BYTES = 400 * 1024 * 1024


def calculate_size(path: Path) -> int:
    return sum(file.stat().st_size for file in path.rglob("*") if file.is_file())


if __name__ == "__main__":
    image_root = Path(__file__).resolve().parents[1] / "public" / "img"
    total_size = calculate_size(image_root)
    print(f"Image budget used: {total_size} bytes")
    if total_size > MAX_IMAGE_BUDGET_BYTES:
        raise SystemExit(1)
