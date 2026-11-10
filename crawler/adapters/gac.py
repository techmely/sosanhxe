from .base import HtmlAdapter


class GacAdapter(HtmlAdapter):
    """GAC: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.gac)."""

    brand_id = "gac"
