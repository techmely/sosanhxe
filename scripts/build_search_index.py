from __future__ import annotations

from pathlib import Path


if __name__ == "__main__":
    output = Path(__file__).resolve().parents[1] / "data" / "search-index.json"
    output.write_text("[]\n", encoding="utf-8")
    print(f"Built {output}")
