from __future__ import annotations

from datetime import datetime, timezone


def render_report(results: list[dict]) -> str:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines = [f"# Crawl report ({now})", "", "| Hãng | Trạng thái | Mẫu xe | Có giá | Lỗi |", "|---|---|---|---|---|"]
    for r in results:
        lines.append(f"| {r['brand']} | {r['status']} | {r.get('models', 0)} | {r.get('with_price', 0)} | {len(r.get('errors', []))} |")
    for r in results:
        if r.get("errors") or r.get("missing") or r.get("unmapped") or r.get("review"):
            lines += ["", f"## {r['brand']}"]
            for e in r.get("errors", []):
                lines.append(f"- ❌ {e}")
            for m in r.get("unmapped", []):
                lines.append(f"- ❓ Mẫu chưa có trong data/ (cần thêm tay metadata): {m}")
            for m in r.get("missing", []):
                lines.append(f"- ⚠️ Thiếu: {m}")
            for m in r.get("review", []):
                lines.append(f"- 🔎 needs_review: {m}")
            for m in r.get("diff", []):
                lines.append(f"- 🔀 Thay đổi lớn: {m}")
    return "\n".join(lines) + "\n"
