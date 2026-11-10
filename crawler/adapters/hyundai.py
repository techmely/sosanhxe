from .base import HtmlAdapter


class HyundaiAdapter(HtmlAdapter):
    """Hyundai: dùng parser HTML chung. Chỉnh selector trong config/adapters.yaml (brands.hyundai)."""

    brand_id = "hyundai"
