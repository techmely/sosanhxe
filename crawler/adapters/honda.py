from .base import HtmlAdapter


class HondaAdapter(HtmlAdapter):
    """Honda: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.honda)."""

    brand_id = "honda"
