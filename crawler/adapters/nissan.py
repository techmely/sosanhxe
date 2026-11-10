from .base import HtmlAdapter


class NissanAdapter(HtmlAdapter):
    """Nissan: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.nissan)."""

    brand_id = "nissan"
