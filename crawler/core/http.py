"""Polite HTTP client: robots.txt, per-domain rate limit, retry+backoff, disk cache, allow-list."""
from __future__ import annotations

import hashlib
import time
import urllib.robotparser
from pathlib import Path
from urllib.parse import urlparse

import httpx
import yaml

ROOT = Path(__file__).resolve().parents[2]
USER_AGENT = "SoSanhXeBot/0.1 (+https://github.com/techmely/sosanhxe; data aggregation for public specs)"


def load_allowed_domains(path: Path | None = None) -> dict[str, bool]:
    src = yaml.safe_load((path or ROOT / "config" / "sources.yaml").read_text(encoding="utf-8")) or []
    return {s["domain"]: bool(s.get("allowed")) for s in src}


class HttpClient:
    def __init__(
        self,
        *,
        min_interval: float = 2.0,
        retries: int = 3,
        cache_dir: Path | None = ROOT / ".cache",
        allowed: dict[str, bool] | None = None,
        transport: httpx.BaseTransport | None = None,
        sleep=time.sleep,
        respect_robots: bool = True,
    ) -> None:
        self.min_interval = min_interval
        self.retries = retries
        self.cache_dir = cache_dir
        self.allowed = allowed if allowed is not None else load_allowed_domains()
        self._client = httpx.Client(headers={"User-Agent": USER_AGENT}, timeout=30, follow_redirects=True, transport=transport)
        self._last: dict[str, float] = {}
        self._robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}
        self._sleep = sleep
        self.respect_robots = respect_robots
        self.errors: list[str] = []

    # --- policy ---------------------------------------------------------
    def domain_allowed(self, host: str) -> bool:
        host = host.removeprefix("www.")
        return any(self.allowed.get(d) and (host == d or host.endswith("." + d)) for d in self.allowed)

    def _robots_ok(self, url: str) -> bool:
        if not self.respect_robots:
            return True
        p = urlparse(url)
        origin = f"{p.scheme}://{p.netloc}"
        if origin not in self._robots:
            rp = urllib.robotparser.RobotFileParser()
            try:
                r = self._client.get(f"{origin}/robots.txt")
                if r.status_code == 200:
                    rp.parse(r.text.splitlines())
                    self._robots[origin] = rp
                else:
                    self._robots[origin] = None  # no robots.txt -> allowed
            except httpx.HTTPError:
                self._robots[origin] = None
        rp = self._robots[origin]
        return True if rp is None else rp.can_fetch(USER_AGENT, url)

    def _throttle(self, host: str) -> None:
        wait = self._last.get(host, 0) + self.min_interval - time.monotonic()
        if wait > 0:
            self._sleep(wait)
        self._last[host] = time.monotonic()

    # --- cache ----------------------------------------------------------
    def _cache_path(self, url: str, params: dict | None) -> Path | None:
        if not self.cache_dir:
            return None
        key = hashlib.sha256((url + repr(sorted((params or {}).items()))).encode()).hexdigest()
        return self.cache_dir / f"{key}.bin"

    # --- public ---------------------------------------------------------
    def get(self, url: str, params: dict | None = None) -> httpx.Response | None:
        """Return a Response, or None if blocked/failed (the reason is appended to self.errors)."""
        host = urlparse(url).netloc
        if not self.domain_allowed(host):
            self.errors.append(f"blocked (not in config/sources.yaml allow-list): {url}")
            return None
        cache = self._cache_path(url, params)
        if cache and cache.exists():
            return httpx.Response(200, content=cache.read_bytes(), request=httpx.Request("GET", url))
        if not self._robots_ok(url):
            self.errors.append(f"blocked by robots.txt: {url}")
            return None
        last_exc: str = ""
        for attempt in range(self.retries):
            self._throttle(host)
            try:
                resp = self._client.get(url, params=params)
                if resp.status_code in (401, 403):
                    self.errors.append(f"HTTP {resp.status_code} (login/captcha/paywall not bypassed): {url}")
                    return None
                if resp.status_code >= 500 or resp.status_code == 429:
                    last_exc = f"HTTP {resp.status_code}"
                    self._sleep(2 ** attempt)
                    continue
                if resp.status_code >= 400:
                    self.errors.append(f"HTTP {resp.status_code}: {url}")
                    return None
                if cache:
                    cache.parent.mkdir(parents=True, exist_ok=True)
                    cache.write_bytes(resp.content)
                return resp
            except httpx.HTTPError as exc:
                last_exc = repr(exc)
                self._sleep(2 ** attempt)
        self.errors.append(f"failed after {self.retries} attempts ({last_exc}): {url}")
        return None

    def close(self) -> None:
        self._client.close()
