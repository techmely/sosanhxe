from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol


@dataclass
class ModelStub:
    id: str
    name: str
    url: str | None


@dataclass
class PriceRecord:
    model_id: str
    variant_id: str
    variant_name: str
    price_listed_vnd: int | None
    source_url: str
    crawled_at: str
    year: int | None = None
    promotion_note: str | None = None


@dataclass
class VariantSpecs:
    model_id: str
    variant_id: str
    variant_name: str
    specs: dict
    source_url: str
    crawled_at: str
    year: int | None = None
    price_listed_vnd: int | None = None
    unknown_labels: list[str] = field(default_factory=list)


@dataclass
class ImageRecord:
    model_id: str
    year: int
    url_original: str
    source_page: str
    credit: str
    type: str = "exterior"
    color_name: str | None = None


class BrandAdapter(Protocol):
    def list_models(self) -> list[ModelStub]: ...

    def fetch_prices(self) -> list[PriceRecord]: ...

    def fetch_specs(self, model: ModelStub) -> list[VariantSpecs]: ...

    def fetch_images(self, model: ModelStub) -> list[ImageRecord]: ...
