"""Config-driven HTML adapter. Parsing is pure (HTML in -> records out) so it is testable with fixtures."""
from __future__ import annotations

import re
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

import yaml
from selectolax.lexbor import LexborHTMLParser as HTMLParser

from ..core.http import HttpClient
from ..core.interfaces import ImageRecord, ModelStub, PriceRecord, VariantSpecs
from ..core.normalizer import parse_vnd, slugify
from ..core.specmap import build_specs

ROOT = Path(__file__).resolve().parents[2]


def load_selectors(brand_id: str) -> dict:
    cfg = yaml.safe_load((ROOT / "config" / "adapters.yaml").read_text(encoding="utf-8"))
    return {**cfg["default"], **(cfg.get("brands", {}).get(brand_id) or {})}


def text(node) -> str:
    return re.sub(r"\s+", " ", node.text(separator=" ")).strip() if node else ""


class HtmlAdapter:
    brand_id = ""
    credit_template = "Ảnh: {brand}"

    def __init__(self, brand_cfg: dict, http: HttpClient | None = None, selectors: dict | None = None) -> None:
        self.cfg = brand_cfg
        self.http = http
        self.sel = selectors or load_selectors(brand_cfg["id"])
        self.today = date.today().isoformat()

    # ---- pure parsers -------------------------------------------------
    def parse_model_links(self, html: str, base_url: str) -> list[ModelStub]:
        tree = HTMLParser(html)
        pattern = re.compile(self.sel["model_link_pattern"])
        seen: dict[str, ModelStub] = {}
        for a in tree.css("a[href]"):
            href = urljoin(base_url, a.attributes.get("href", ""))
            m = pattern.search(href)
            if not m:
                continue
            slug = slugify(m.group("slug") if "slug" in m.groupdict() else m.group(1))
            name = text(a) or slug.replace("-", " ").title()
            seen.setdefault(slug, ModelStub(id=slug, name=name, url=href))
        return list(seen.values())

    def parse_prices(self, html: str, url: str, model: ModelStub) -> list[PriceRecord]:
        tree = HTMLParser(html)
        out: list[PriceRecord] = []
        for item in tree.css(self.sel["variant_item"]):
            name = text(item.css_first(self.sel["variant_name"]))
            price = parse_vnd(text(item.css_first(self.sel["variant_price"])))
            if not name:
                continue
            out.append(PriceRecord(model.id, f"{model.id}-{slugify(name)}", name, price, url, self.today))
        if out:
            return out
        # Fallback: a "Giá niêm yết" row inside the spec table.
        for rec in self.parse_specs(html, url, model):
            if rec.price_listed_vnd is not None:
                out.append(PriceRecord(model.id, rec.variant_id, rec.variant_name, rec.price_listed_vnd, url, self.today))
        return out

    def parse_spec_table(self, html: str) -> list[tuple[list[str], list[tuple[str, list[str]]]]]:
        """Return [(variant_names, [(label, [value per variant])])] for each spec table."""
        tree = HTMLParser(html)
        tables = []
        for table in tree.css(self.sel["spec_table"]):
            rows = [[text(c) for c in tr.css("th,td")] for tr in table.css("tr")]
            rows = [r for r in rows if any(r)]
            if len(rows) < 2:
                continue
            header = rows[0]
            if len(header) >= 2 and (header[0] == "" or re.search(r"(thông số|phiên bản|specification|version)", header[0], re.I)):
                names, body = header[1:], rows[1:]
            else:
                names, body = [], rows
            width = max(len(names), 1)
            parsed = [(r[0], (r[1:] + [""] * width)[:width]) for r in body if len(r) >= 2]
            tables.append((names or [""], parsed))
        return tables

    def parse_specs(self, html: str, url: str, model: ModelStub) -> list[VariantSpecs]:
        merged: dict[int, tuple[str, list[tuple[str, str]]]] = {}
        for names, rows in self.parse_spec_table(html):
            for i, name in enumerate(names):
                key = i
                bucket = merged.setdefault(key, (name or model.name, []))
                bucket[1].extend((label, vals[i]) for label, vals in rows if i < len(vals))
        out = []
        for name, pairs in merged.values():
            specs, price, unknown = build_specs(pairs)
            out.append(VariantSpecs(model.id, f"{model.id}-{slugify(name)}", name, specs, url, self.today,
                                    price_listed_vnd=price, unknown_labels=unknown))
        return out

    def parse_images(self, html: str, url: str, model: ModelStub) -> list[ImageRecord]:
        tree = HTMLParser(html)
        found: list[ImageRecord] = []
        og = tree.css_first('meta[property="og:image"]')
        if og and og.attributes.get("content"):
            found.append(ImageRecord(model.id, date.today().year, urljoin(url, og.attributes["content"]), url,
                                     self.credit_template.format(brand=self.cfg["name"])))
        for img in tree.css(self.sel["gallery_image"]):
            src = img.attributes.get("data-src") or img.attributes.get("src")
            if not src or src.startswith("data:"):
                continue
            alt = (img.attributes.get("alt") or "").lower()
            kind = "interior" if re.search(r"nội thất|interior", alt) else "exterior"
            full = urljoin(url, src)
            if all(r.url_original != full for r in found):
                found.append(ImageRecord(model.id, date.today().year, full, url, self.credit_template.format(brand=self.cfg["name"]), type=kind))
        return found

    # ---- IO -----------------------------------------------------------
    def _page(self, url: str) -> str | None:
        assert self.http is not None
        resp = self.http.get(url)
        return resp.text if resp is not None else None

    def list_models(self) -> list[ModelStub]:
        url = self.cfg["price_list_url"]
        html = self._page(url)
        return self.parse_model_links(html, url) if html else []

    def fetch_model_prices(self, model: ModelStub) -> list[PriceRecord]:
        html = model.url and self._page(model.url)
        return self.parse_prices(html, model.url, model) if html else []

    def fetch_prices(self) -> list[PriceRecord]:
        out: list[PriceRecord] = []
        for model in self.list_models():
            out += self.fetch_model_prices(model)
        return out

    def fetch_specs(self, model: ModelStub) -> list[VariantSpecs]:
        html = model.url and self._page(model.url)
        return self.parse_specs(html, model.url, model) if html else []

    def fetch_images(self, model: ModelStub) -> list[ImageRecord]:
        html = model.url and self._page(model.url)
        return self.parse_images(html, model.url, model) if html else []
