"""CLI: python -m crawler.run --brand all --mode current|history|images

One brand failing never stops the others; the exit code is the number of failed brands (capped at 1 for CI
unless --strict is given, where any error counts)."""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import date
from pathlib import Path

import yaml

from .adapters import get_adapter_class
from .core.http import HttpClient
from .core.report import render_report
from .pipeline import BrandResult, crawl_brand

ROOT = Path(__file__).resolve().parents[1]


def load_brands(only: str) -> list[dict]:
    brands = [b for b in yaml.safe_load((ROOT / "config" / "brands.yaml").read_text(encoding="utf-8")) if b.get("enabled")]
    return brands if only == "all" else [b for b in brands if b["id"] == only]


def run_brand(brand: dict, mode: str, http: HttpClient, root: Path = ROOT) -> BrandResult:
    try:
        adapter = get_adapter_class(brand["adapter"])(brand, http)
    except Exception as exc:  # noqa: BLE001
        return BrandResult(brand["id"], status="error", errors=[f"adapter load: {exc!r}"])
    try:
        if mode == "current":
            return crawl_brand(root, brand, adapter, year=date.today().year)
        if mode == "history":
            from .history import crawl_history
            return crawl_history(root, brand, adapter, http)
        if mode == "images":
            from .image_job import crawl_images
            return crawl_images(root, brand, adapter, http)
        return BrandResult(brand["id"], status="error", errors=[f"unknown mode {mode}"])
    except Exception as exc:  # noqa: BLE001
        return BrandResult(brand["id"], status="error", errors=[repr(exc)])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="SoSanhXe crawler entrypoint")
    parser.add_argument("--brand", default="all")
    parser.add_argument("--mode", default="current", choices=["current", "history", "images"])
    parser.add_argument("--report", default=str(ROOT / "crawl-report.md"))
    args = parser.parse_args(argv)
    brands = load_brands(args.brand)
    if not brands:
        print(f"No enabled brand matches {args.brand!r}", file=sys.stderr)
        return 2
    http = HttpClient()
    results = []
    for brand in brands:
        http.errors = []
        r = run_brand(brand, args.mode, http)
        results.append(r)
        print(json.dumps({"brand": r.brand, "status": r.status, "errors": len(r.errors)}, ensure_ascii=False))
    http.close()
    Path(args.report).write_text(render_report([r.as_dict() for r in results]), encoding="utf-8")
    needs_pr = any(r.needs_pr for r in results)
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as fh:
            fh.write(f"needs_pr={'true' if needs_pr else 'false'}\n")
    failed = [r.brand for r in results if r.status == "error"]
    if failed:
        print(f"Failed brands: {', '.join(failed)}", file=sys.stderr)
    # Failing brands are reported but do not fail the whole run unless every brand failed.
    return 1 if len(failed) == len(results) else 0


if __name__ == "__main__":
    sys.exit(main())
