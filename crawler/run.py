from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime


def run(brand: str, mode: str) -> dict:
    return {
        "brand": brand,
        "mode": mode,
        "status": "not_implemented",
        "timestamp": datetime.now(UTC).isoformat(),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="XeScope crawler entrypoint")
    parser.add_argument("--brand", default="all")
    parser.add_argument("--mode", default="current", choices=["current", "history", "images"])
    args = parser.parse_args()
    print(json.dumps(run(args.brand, args.mode), ensure_ascii=False))
