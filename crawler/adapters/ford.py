from .base import HtmlAdapter


class FordAdapter(HtmlAdapter):
    """Ford: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.ford)."""

    brand_id = "ford"
