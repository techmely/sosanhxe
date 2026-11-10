from .base import HtmlAdapter


class PeugeotAdapter(HtmlAdapter):
    """Peugeot: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.peugeot)."""

    brand_id = "peugeot"
