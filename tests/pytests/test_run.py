import json
import shutil
from pathlib import Path

from crawler import run as runner
from crawler.core.interfaces import ModelStub, PriceRecord, VariantSpecs
from crawler.pipeline import crawl_brand

ROOT = Path(__file__).resolve().parents[2]


class FakeAdapter:
    http = None

    def __init__(self, fail=False):
        self.fail = fail

    def list_models(self):
        if self.fail:
            raise RuntimeError("boom")
        return [ModelStub("vios", "Vios", "https://x/vios"), ModelStub("totally-new", "Totally New", "https://x/new")]

    def fetch_specs(self, stub):
        return [VariantSpecs(stub.id, f"{stub.id}-g", "G", {"engine": {"power_hp": 5000}}, "https://x", "2026-11-10")]

    def fetch_model_prices(self, stub):
        return [PriceRecord(stub.id, f"{stub.id}-g", "G", 560_000_000, "https://x", "2026-11-10")]


def make_root(tmp_path):
    shutil.copytree(ROOT / "config", tmp_path / "config")
    (tmp_path / "data" / "models").mkdir(parents=True)
    shutil.copytree(ROOT / "data" / "models" / "toyota", tmp_path / "data" / "models" / "toyota")
    (tmp_path / "data" / "models" / "catalog.json").write_text("[]")
    return tmp_path


def test_unmapped_models_reported_not_invented(tmp_path):
    root = make_root(tmp_path)
    res = crawl_brand(root, {"id": "toyota", "name": "Toyota"}, FakeAdapter(), year=2025)
    assert any("Totally New" in u for u in res.unmapped)
    assert not (root / "data" / "models" / "toyota" / "totally-new.json").exists()
    saved = json.loads((root / "data" / "models" / "toyota" / "vios.json").read_text())
    v = next(v for y in saved["model_years"] for v in y["variants"] if v["id"] == "vios-g")
    assert v["price_listed_vnd"] == 560_000_000 and v["needs_review"] is True  # power 5000hp out of range
    assert v["price_source_url"] == "https://x"


def test_failing_brand_does_not_stop_others(tmp_path, monkeypatch):
    class Boom:
        def __init__(self, cfg, http): raise RuntimeError("no adapter")

    class Fine(FakeAdapter):
        def __init__(self, cfg, http): super().__init__()
    monkeypatch.setattr(runner, "get_adapter_class", lambda name: Boom if name == "toyota" else Fine)
    root = make_root(tmp_path)
    brands = [{"id": "toyota", "name": "Toyota", "adapter": "toyota"}, {"id": "hyundai", "name": "Hyundai", "adapter": "hyundai"}]
    results = [runner.run_brand(b, "current", None, root) for b in brands]
    assert results[0].status == "error"
    assert results[1].status in {"ok", "no_models"}


def test_run_all_exit_code_zero_when_some_succeed(tmp_path, monkeypatch):
    monkeypatch.setattr(runner, "load_brands", lambda only: [{"id": "toyota", "name": "Toyota", "adapter": "toyota"}])
    monkeypatch.setattr(runner, "run_brand", lambda b, m, h, root=None: runner.BrandResult("toyota"))
    assert runner.main(["--report", str(tmp_path / "r.md")]) == 0
    assert (tmp_path / "r.md").exists()
