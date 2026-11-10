import httpx
import pytest

from crawler.core.aliases import resolve
from crawler.core.diff import diff_models
from crawler.core.http import HttpClient
from crawler.core.normalizer import parse_dimensions, parse_number, parse_vnd
from crawler.core.ranges import out_of_range
from crawler.core.units import to_hp
from crawler.core.wayback import monthly, parse_cdx


@pytest.mark.parametrize("text,expected", [
    ("1.150.000.000 VNĐ", 1_150_000_000), ("1,15 tỷ", 1_150_000_000), ("860 triệu", 860_000_000),
    ("Giá từ 545.000.000đ", 545_000_000), ("1.05 tỷ", 1_050_000_000), ("abc", None), ("12", None), (None, None),
])
def test_parse_vnd(text, expected):
    assert parse_vnd(text) == expected


def test_parse_number_and_dimensions():
    assert parse_number("1.497 cc") == 1497
    assert parse_number("2,0 L") == 2.0
    assert parse_number("1.8") == 1.8
    assert parse_dimensions("4.460 x 1.825 x 1.620 mm") == (4460, 1825, 1620)


def test_units_keep_original():
    hp, orig, unit = to_hp(100, "kw")
    assert unit == "kw" and orig == 100 and 134 < hp < 135
    assert to_hp(None, "ps") == (None, None, None)


def test_alias_and_ranges():
    assert resolve("Công suất tối đa") == "engine.power_hp"
    assert resolve("Max power") == "engine.power_hp"
    assert resolve("totally unknown label") is None
    assert out_of_range({"engine": {"power_hp": 5000}}) == ["engine.power_hp"]
    assert out_of_range({"engine": {"power_hp": 150}}) == []


def _model(price, specs):
    return {"model_years": [{"variants": [{"id": "v1", "price_listed_vnd": price, "specs": specs}]}]}


def test_diff_large_price_change_and_field_loss():
    assert diff_models(_model(100, {"a": 1}), _model(110, {"a": 1})).needs_pr is False
    assert diff_models(_model(100, {"a": 1}), _model(130, {"a": 1})).needs_pr is True
    old = {"a": 1, "b": 2, "c": 3, "d": 4}
    assert diff_models(_model(100, old), _model(100, {"a": 1})).needs_pr is True
    assert diff_models(None, _model(1, {})).needs_pr is False


def test_wayback_monthly():
    rows = [["timestamp", "original"], ["20240101000000", "u"], ["20240115000000", "u"], ["20240210000000", "u"]]
    snaps = monthly(parse_cdx(rows))
    assert [s.timestamp[:6] for s in snaps] == ["202401", "202402"]
    assert "20240101000000id_/u" in snaps[0].raw_url and snaps[0].date == "2024-01-01"


def _client(handler, allowed=None, **kw):
    return HttpClient(transport=httpx.MockTransport(handler), allowed=allowed or {"example.vn": True},
                      cache_dir=None, sleep=lambda s: None, min_interval=0, **kw)


def test_http_blocks_unlisted_and_disallowed_domains():
    c = _client(lambda r: httpx.Response(200, text="ok"), {"example.vn": True, "bad.vn": False})
    assert c.get("https://bad.vn/x") is None
    assert c.get("https://other.vn/x") is None
    assert len(c.errors) == 2


def test_http_respects_robots():
    def handler(req):
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private")
        return httpx.Response(200, text="ok")
    c = _client(handler)
    assert c.get("https://example.vn/public").text == "ok"
    assert c.get("https://example.vn/private/x") is None


def test_http_retries_then_gives_up_and_does_not_bypass_403():
    calls = {"n": 0}

    def flaky(req):
        if req.url.path == "/robots.txt":
            return httpx.Response(404)
        calls["n"] += 1
        return httpx.Response(503)
    c = _client(flaky)
    assert c.get("https://example.vn/a") is None and calls["n"] == 3
    c2 = _client(lambda r: httpx.Response(404 if r.url.path == "/robots.txt" else 403))
    assert c2.get("https://example.vn/a") is None
    assert "not bypassed" in c2.errors[0]
