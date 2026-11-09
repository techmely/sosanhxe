from __future__ import annotations

from crawler.core.interfaces import BrandAdapter, ImageRecord, ModelStub, PriceRecord, VariantSpecs


class HyundaiAdapter(BrandAdapter):
    def list_models(self) -> list[ModelStub]:
        return []

    def fetch_prices(self) -> list[PriceRecord]:
        return []

    def fetch_specs(self, model: ModelStub) -> list[VariantSpecs]:
        return []

    def fetch_images(self, model: ModelStub) -> list[ImageRecord]:
        return []
