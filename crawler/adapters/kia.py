from .base import HtmlAdapter


class KiaAdapter(HtmlAdapter):
    """Kia: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.kia)."""

    brand_id = "kia"
