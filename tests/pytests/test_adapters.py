from pathlib import Path

import yaml

from crawler.adapters import get_adapter_class
from crawler.core.images import image_alt, pick_images, process_image
from crawler.core.interfaces import ImageRecord, ModelStub

FIX = Path(__file__).resolve().parents[1] / "fixtures" / "generic"
ROOT = Path(__file__).resolve().parents[2]
BRANDS = yaml.safe_load((ROOT / "config" / "brands.yaml").read_text(encoding="utf-8"))


def test_every_enabled_brand_has_adapter():
    for b in (x for x in BRANDS if x.get("enabled")):
        cls = get_adapter_class(b["adapter"])
        assert cls.brand_id == b["id"]


def adapter(brand_id="toyota"):
    cfg = next(b for b in BRANDS if b["id"] == brand_id)
    return get_adapter_class(cfg["adapter"])(cfg, http=None)


def test_model_links():
    stubs = adapter().parse_model_links((FIX / "list-page.html").read_text(), "https://www.toyota.com.vn/o-to")
    assert [s.id for s in stubs] == ["corolla-cross", "vios"]


def test_prices_and_specs_from_fixture():
    a = adapter()
    html = (FIX / "model-page.html").read_text()
    stub = ModelStub("corolla-cross", "Corolla Cross", "https://x/o-to/corolla-cross")
    prices = a.parse_prices(html, stub.url, stub)
    assert {p.variant_name: p.price_listed_vnd for p in prices} == {"1.8V": 860_000_000, "1.8HEV": 1_050_000_000}
    specs = {s.variant_name: s.specs for s in a.parse_specs(html, stub.url, stub)}
    v = specs["1.8V"]
    assert v["dimensions"]["length_mm"] == 4460 and v["dimensions"]["height_mm"] == 1620
    assert v["transmission"]["type"] == "CVT" and v["dimensions"]["seats"] == 5
    assert v["engine"]["power_unit_original"] == "ps" and v["engine"]["power_hp_original"] == 138
    assert specs["1.8HEV"]["engine"]["power_unit_original"] == "kw"
    assert specs["1.8HEV"]["transmission"]["type"] == "eCVT"
    # missing values stay null, never guessed
    assert v["electric"]["battery_kwh"] is None


def test_unknown_labels_reported():
    a = adapter()
    stub = ModelStub("corolla-cross", "Corolla Cross", "https://x")
    recs = a.parse_specs((FIX / "model-page.html").read_text(), "https://x", stub)
    assert "Màu sơn thân xe" in recs[0].unknown_labels


def test_images_and_limits():
    a = adapter()
    stub = ModelStub("corolla-cross", "Corolla Cross", "https://x/o-to/c")
    imgs = a.parse_images((FIX / "model-page.html").read_text(), stub.url, stub)
    assert [i.type for i in imgs] == ["exterior", "exterior", "interior"]
    many = [ImageRecord("m", 2025, f"u{i}", "p", "c", type="exterior") for i in range(10)]
    assert len(pick_images(many)) == 3


def test_process_image_webp_and_hash(tmp_path):
    import io

    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (2000, 1000), (10, 20, 30)).save(buf, "JPEG")
    info = process_image(buf.getvalue(), tmp_path, "toyota", "vios", 2025)
    assert (tmp_path / info["url_local"]).exists() and (tmp_path / info["thumb_local"]).exists()
    assert info["width"] == 1200
    assert image_alt("Toyota Corolla Cross", 2025, "exterior", "Trắng") == "Toyota Corolla Cross 2025 – ngoại thất – màu Trắng"
