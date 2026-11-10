from .base import HtmlAdapter


class VinfastAdapter(HtmlAdapter):
    """VinFast: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.vinfast)."""

    brand_id = "vinfast"
