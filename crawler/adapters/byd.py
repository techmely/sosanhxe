from .base import HtmlAdapter


class BydAdapter(HtmlAdapter):
    """BYD: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.byd)."""

    brand_id = "byd"
