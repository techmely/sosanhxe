from .base import HtmlAdapter


class SkodaAdapter(HtmlAdapter):
    """Skoda: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.skoda)."""

    brand_id = "skoda"
