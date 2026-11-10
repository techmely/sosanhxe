from .base import HtmlAdapter


class ToyotaAdapter(HtmlAdapter):
    """Toyota: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.toyota)."""

    brand_id = "toyota"
