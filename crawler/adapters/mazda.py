from .base import HtmlAdapter


class MazdaAdapter(HtmlAdapter):
    """Mazda: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.mazda)."""

    brand_id = "mazda"
