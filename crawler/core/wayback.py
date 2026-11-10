"""Wayback Machine client: ~1 snapshot per month of a URL via the CDX API."""
from __future__ import annotations

from dataclasses import dataclass

from .http import HttpClient

CDX = "https://web.archive.org/cdx/search/cdx"


@dataclass
class Snapshot:
    timestamp: str  # YYYYMMDDhhmmss
    original: str

    @property
    def date(self) -> str:
        t = self.timestamp
        return f"{t[0:4]}-{t[4:6]}-{t[6:8]}"

    @property
    def raw_url(self) -> str:
        """`id_` returns the original bytes without the Wayback toolbar/rewritten links."""
        return f"https://web.archive.org/web/{self.timestamp}id_/{self.original}"


def parse_cdx(rows: list[list[str]]) -> list[Snapshot]:
    if not rows:
        return []
    header, *data = rows
    ix = {name: i for i, name in enumerate(header)}
    return [Snapshot(r[ix["timestamp"]], r[ix["original"]]) for r in data]


def monthly(snapshots: list[Snapshot]) -> list[Snapshot]:
    seen: set[str] = set()
    out = []
    for s in sorted(snapshots, key=lambda x: x.timestamp):
        month = s.timestamp[:6]
        if month not in seen:
            seen.add(month)
            out.append(s)
    return out


def list_snapshots(http: HttpClient, url: str, year_from: int, year_to: int) -> list[Snapshot]:
    resp = http.get(
        CDX,
        params={"url": url, "from": str(year_from), "to": str(year_to), "output": "json",
                "filter": "statuscode:200", "fl": "timestamp,original"},
    )
    if resp is None:
        return []
    return monthly(parse_cdx(resp.json()))
