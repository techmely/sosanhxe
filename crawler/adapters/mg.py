from .base import HtmlAdapter


class MgAdapter(HtmlAdapter):
    """MG: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.mg)."""

    brand_id = "mg"
